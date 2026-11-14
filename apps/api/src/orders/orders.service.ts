import { BadRequestException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Order, OrderEvent, OrderStatus, Prisma, Role } from '@prisma/client';
import { randomBytes } from 'crypto';
import { APP_CONFIG, AppConfig } from '../config';
import { TimersQueue } from '../jobs/timers.queue';
import { Notifier } from '../notifier/notifier';
import { PrismaService } from '../prisma/prisma.service';
import { OrderEventsPublisher } from '../realtime/publisher';
import { Effects, effectsFor } from './failure-rules';
import { InvalidTransitionError, OrderAction } from './order-state';

export interface Actor {
  id: string;
  role: Role;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  address: string;
  lat?: number;
  lng?: number;
}

/** Statuses a driver is actively working on (shown in the driver app). */
export const DRIVER_ACTIVE_STATUSES: OrderStatus[] = [
  OrderStatus.ASSIGNED,
  OrderStatus.PICKED_UP,
  OrderStatus.ARRIVED,
  OrderStatus.AWAITING_CUSTOMER,
  OrderStatus.ADDRESS_PENDING,
];

const newToken = () => randomBytes(32).toString('base64url');
const newCode = () => `ORD-${randomBytes(4).toString('hex').toUpperCase()}`;

@Injectable()
export class OrdersService {
  private readonly log = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly timers: TimersQueue,
    private readonly notifier: Notifier,
    private readonly publisher: OrderEventsPublisher,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  async create(input: CreateOrderInput, actor: Actor | null = null): Promise<Order> {
    const order = await this.prisma.order.create({
      data: {
        ...input,
        code: newCode(),
        trackingToken: newToken(),
        events: { create: { type: 'CREATED', status: OrderStatus.CREATED, actorId: actor?.id } },
      },
    });
    this.publisher.orderUpdated(order);
    return order;
  }

  async assign(orderId: string, driverId: string, actor: Actor): Promise<Order> {
    const driver = await this.prisma.user.findUnique({ where: { id: driverId } });
    if (!driver || driver.role !== Role.DRIVER) throw new BadRequestException('driverId is not a driver');
    return this.transition(orderId, { type: 'ASSIGN' }, actor, { data: { driverId } });
  }

  /** Apply a driver/system action to an order: status + timeline in one transaction, then side effects. */
  apply(orderId: string, action: OrderAction, actor: Actor | null, note?: string): Promise<Order> {
    return this.transition(orderId, action, actor, { note });
  }

  async updateAddressAndFix(orderId: string, addr: { address: string; lat: number; lng: number }): Promise<Order> {
    return this.transition(orderId, { type: 'ADDRESS_FIXED' }, null, { data: addr, note: 'Customer corrected address' });
  }

  timeline(orderId: string): Promise<OrderEvent[]> {
    return this.prisma.orderEvent.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } });
  }

  async getOrThrow(orderId: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  list(status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: status ? { status } : {},
      orderBy: { updatedAt: 'desc' },
      include: { driver: { select: { id: true, name: true } } },
    });
  }

  listForDriver(driverId: string) {
    return this.prisma.order.findMany({
      where: { driverId, status: { in: DRIVER_ACTIVE_STATUSES } },
      orderBy: { updatedAt: 'asc' },
    });
  }

  private async transition(
    orderId: string,
    action: OrderAction,
    actor: Actor | null,
    opts: { note?: string; data?: Prisma.OrderUncheckedUpdateManyInput } = {},
  ): Promise<Order> {
    const { order, effects, replacement } = await this.prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({ where: { id: orderId } });
      if (!current) throw new NotFoundException('Order not found');
      if (actor?.role === Role.DRIVER && current.driverId !== actor.id) {
        throw new ForbiddenException('This order is not assigned to you');
      }
      const effects = effectsFor(current.status, action, this.cfg);

      const data: Prisma.OrderUncheckedUpdateManyInput = { ...opts.data, status: effects.status };
      if (action.type === 'FAIL') data.failureReason = action.reason;
      if (effects.status === OrderStatus.ADDRESS_PENDING) {
        data.addressDeadline = new Date(Date.now() + this.cfg.addressFixWindowMs);
      } else if (current.status === OrderStatus.ADDRESS_PENDING) {
        data.addressDeadline = null;
      }
      // A new reschedule needs a new slot from the customer; a chosen slot survives reassignment.
      if (effects.status === OrderStatus.RESCHEDULED) data.scheduledFor = null;

      // Optimistic concurrency: only succeeds if nobody changed the status since we read it.
      const res = await tx.order.updateMany({ where: { id: orderId, status: current.status }, data });
      if (res.count === 0) {
        const latest = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
        throw new InvalidTransitionError(latest.status, action);
      }

      await tx.orderEvent.create({
        data: {
          orderId,
          type: action.type,
          status: effects.status,
          reason: action.type === 'FAIL' ? action.reason : null,
          actorId: actor?.id ?? null,
          note: opts.note ?? null,
        },
      });

      let replacement: Order | null = null;
      if (effects.createReplacement) {
        replacement = await tx.order.create({
          data: {
            code: `${current.code}-R`,
            customerName: current.customerName,
            customerPhone: current.customerPhone,
            address: current.address,
            lat: current.lat,
            lng: current.lng,
            parentOrderId: current.id,
            trackingToken: newToken(),
            events: {
              create: { type: 'CREATED', status: OrderStatus.CREATED, note: `Replacement for ${current.code}` },
            },
          },
        });
      }

      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      return { order, effects, replacement };
    });

    await this.runSideEffects(order, effects, replacement);
    return order;
  }

  private async runSideEffects(order: Order, effects: Effects, replacement: Order | null) {
    if (effects.cancelTimers) await this.safely('cancel timers', () => this.timers.cancelAll(order.id));
    for (const t of effects.schedule) {
      await this.safely('schedule timer', () => this.timers.schedule(order.id, t.name, t.delayMs));
    }

    const driver = order.driverId
      ? await this.prisma.user.findUnique({ where: { id: order.driverId }, select: { name: true } })
      : null;
    for (const template of effects.notify) {
      const linkToken = template === 'DAMAGED_REPLACEMENT' && replacement ? replacement.trackingToken : order.trackingToken;
      try {
        const { channel } = await this.notifier.send({
          to: order.customerPhone,
          template,
          params: {
            customerName: order.customerName,
            orderCode: order.code,
            link: `${this.cfg.publicWebUrl}/t/${linkToken}`,
            driverName: driver?.name,
          },
        });
        await this.prisma.orderEvent.create({
          data: { orderId: order.id, type: 'NOTIFIED', note: `${template} via ${channel}` },
        });
      } catch (err) {
        this.log.warn(`Notification ${template} failed for ${order.code}: ${(err as Error).message}`);
        await this.prisma.orderEvent.create({ data: { orderId: order.id, type: 'NOTIFY_FAILED', note: template } });
      }
    }

    this.publisher.orderUpdated(order);
    if (replacement) this.publisher.orderUpdated(replacement);
  }

  private async safely(what: string, fn: () => Promise<void>) {
    try {
      await fn();
    } catch (err) {
      this.log.error(`Failed to ${what}: ${(err as Error).message}`);
    }
  }
}
