import { Body, Controller, ForbiddenException, Get, Param, ParseEnumPipe, Post, Query, UseGuards } from '@nestjs/common';
import { OrderStatus, Role } from '@prisma/client';
import { AuthGuard, CurrentUser, Roles } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AssignDto, CreateOrderDto, FailDto } from './dto';
import { Actor, OrdersService } from './orders.service';

@Controller()
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
  ) {}

  // ---- Admin ----
  @Post('orders')
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: Actor) {
    return this.orders.create(dto, user);
  }

  @Post('orders/:id/assign')
  @Roles(Role.ADMIN)
  assign(@Param('id') id: string, @Body() dto: AssignDto, @CurrentUser() user: Actor) {
    return this.orders.assign(id, dto.driverId, user);
  }

  @Get('orders')
  @Roles(Role.ADMIN)
  list(@Query('status', new ParseEnumPipe(OrderStatus, { optional: true })) status?: OrderStatus) {
    return this.orders.list(status);
  }

  @Get('drivers')
  @Roles(Role.ADMIN)
  drivers() {
    return this.prisma.user.findMany({
      where: { role: Role.DRIVER },
      select: { id: true, name: true, phone: true },
      orderBy: { name: 'asc' },
    });
  }

  @Get('orders/:id/timeline')
  async timeline(@Param('id') id: string, @CurrentUser() user: Actor) {
    const order = await this.orders.getOrThrow(id);
    if (user.role === Role.DRIVER && order.driverId !== user.id) throw new ForbiddenException();
    return this.orders.timeline(id);
  }

  // ---- Driver ----
  @Get('driver/orders')
  @Roles(Role.DRIVER)
  myOrders(@CurrentUser() user: Actor) {
    return this.orders.listForDriver(user.id);
  }

  @Post('orders/:id/pickup')
  @Roles(Role.DRIVER)
  pickup(@Param('id') id: string, @CurrentUser() user: Actor) {
    return this.orders.apply(id, { type: 'PICK_UP' }, user);
  }

  @Post('orders/:id/arrive')
  @Roles(Role.DRIVER)
  arrive(@Param('id') id: string, @CurrentUser() user: Actor) {
    return this.orders.apply(id, { type: 'ARRIVE' }, user);
  }

  @Post('orders/:id/deliver')
  @Roles(Role.DRIVER)
  deliver(@Param('id') id: string, @CurrentUser() user: Actor) {
    return this.orders.apply(id, { type: 'DELIVER' }, user);
  }

  @Post('orders/:id/fail')
  @Roles(Role.DRIVER)
  fail(@Param('id') id: string, @Body() dto: FailDto, @CurrentUser() user: Actor) {
    return this.orders.apply(id, { type: 'FAIL', reason: dto.reason }, user, dto.note);
  }
}
