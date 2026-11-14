import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { IsISO8601, IsLatitude, IsLongitude, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderEventsPublisher } from '../realtime/publisher';

class RescheduleDto {
  @IsISO8601({ strict: true })
  slot!: string;
}

class FixAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address!: string;

  @IsLatitude()
  lat!: number;

  @IsLongitude()
  lng!: number;
}

const MAX_RESCHEDULE_DAYS = 7;

/** Public, no-login endpoints reached from WhatsApp/SMS links. The token is the only credential. */
@Controller('t')
export class TrackingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly publisher: OrderEventsPublisher,
  ) {}

  private async byToken(token: string) {
    const order = await this.prisma.order.findUnique({ where: { trackingToken: token } });
    if (!order) throw new NotFoundException('Tracking link not found');
    return order;
  }

  @Get(':token')
  async view(@Param('token') token: string) {
    const order = await this.byToken(token);
    const events = await this.prisma.orderEvent.findMany({
      where: { orderId: order.id, status: { not: null } },
      orderBy: { createdAt: 'asc' },
      select: { type: true, status: true, reason: true, createdAt: true },
    });
    return {
      code: order.code,
      customerName: order.customerName,
      status: order.status,
      failureReason: order.failureReason,
      address: order.address,
      lat: order.lat,
      lng: order.lng,
      scheduledFor: order.scheduledFor,
      addressDeadline: order.addressDeadline,
      timeline: events,
    };
  }

  @Post(':token/reschedule')
  async reschedule(@Param('token') token: string, @Body() dto: RescheduleDto) {
    const order = await this.byToken(token);
    if (order.status !== OrderStatus.RESCHEDULED) {
      throw new ConflictException('This order cannot be rescheduled right now');
    }
    const slot = new Date(dto.slot);
    const now = Date.now();
    if (slot.getTime() <= now || slot.getTime() > now + MAX_RESCHEDULE_DAYS * 86400000) {
      throw new BadRequestException(`slot must be in the next ${MAX_RESCHEDULE_DAYS} days`);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      // Guarded write: if the order left RESCHEDULED since we read it, nothing changes.
      const res = await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.RESCHEDULED },
        data: { scheduledFor: slot },
      });
      if (res.count === 0) throw new ConflictException('This order cannot be rescheduled right now');
      await tx.orderEvent.create({
        data: { orderId: order.id, type: 'RESCHEDULE_REQUESTED', status: OrderStatus.RESCHEDULED, note: slot.toISOString() },
      });
      return tx.order.findUniqueOrThrow({ where: { id: order.id } });
    });
    this.publisher.orderUpdated(updated);
    return { status: updated.status, scheduledFor: updated.scheduledFor };
  }

  @Post(':token/address')
  async fixAddress(@Param('token') token: string, @Body() dto: FixAddressDto) {
    const order = await this.byToken(token);
    if (order.status !== OrderStatus.ADDRESS_PENDING || !order.addressDeadline || order.addressDeadline.getTime() <= Date.now()) {
      throw new ConflictException('The address can no longer be changed for this order');
    }
    const updated = await this.orders.updateAddressAndFix(order.id, dto);
    return { status: updated.status, address: updated.address };
  }
}
