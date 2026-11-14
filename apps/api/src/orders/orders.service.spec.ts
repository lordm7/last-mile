import { Test } from '@nestjs/testing';
import { OrderStatus, Role, User } from '@prisma/client';
import { AppConfigModule } from '../config.module';
import { TimersQueue } from '../jobs/timers.queue';
import { Notifier } from '../notifier/notifier';
import { PrismaModule, PrismaService } from '../prisma/prisma.service';
import { OrderEventsPublisher } from '../realtime/publisher';
import { InvalidTransitionError } from './order-state';
import { OrdersService } from './orders.service';

// Integration test: needs the test Postgres (docker compose up -d && npm run test:db:prepare).
describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: PrismaService;
  let driver: User;
  const timers = { schedule: jest.fn(), cancelAll: jest.fn() };
  const notifier = { send: jest.fn() };
  const publisher = { orderUpdated: jest.fn(), callPrompt: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, PrismaModule],
      providers: [
        OrdersService,
        { provide: TimersQueue, useValue: timers },
        { provide: Notifier, useValue: notifier },
        { provide: OrderEventsPublisher, useValue: publisher },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();
  });

  afterAll(() => prisma.$disconnect());

  beforeEach(async () => {
    jest.clearAllMocks();
    notifier.send.mockResolvedValue({ channel: 'console' });
    await prisma.$executeRawUnsafe('TRUNCATE "OrderEvent", "Order", "User" CASCADE');
    driver = await prisma.user.create({
      data: { name: 'D1', phone: '+966500000002', role: Role.DRIVER, passwordHash: 'x' },
    });
  });

  async function arrivedOrder() {
    const o = await service.create({ customerName: 'Sara', customerPhone: '+966511111111', address: 'Riyadh' });
    const actor = { id: driver.id, role: Role.DRIVER };
    await service.assign(o.id, driver.id, { id: 'admin', role: Role.ADMIN });
    await service.apply(o.id, { type: 'PICK_UP' }, actor);
    await service.apply(o.id, { type: 'ARRIVE' }, actor);
    jest.clearAllMocks();
    notifier.send.mockResolvedValue({ channel: 'console' });
    return { order: o, actor };
  }

  it('FAIL NOT_ANSWERING from ARRIVED → AWAITING_CUSTOMER, reminder + 3-min call prompt', async () => {
    const { order, actor } = await arrivedOrder();
    const updated = await service.apply(order.id, { type: 'FAIL', reason: 'NOT_ANSWERING' }, actor);

    expect(updated.status).toBe(OrderStatus.AWAITING_CUSTOMER);
    const fails = await prisma.orderEvent.findMany({ where: { orderId: order.id, type: 'FAIL' } });
    expect(fails).toHaveLength(1);
    expect(timers.cancelAll).toHaveBeenCalledWith(order.id);
    expect(timers.schedule).toHaveBeenCalledWith(order.id, 'CALL_PROMPT', 180000);
    expect(notifier.send).toHaveBeenCalledWith(expect.objectContaining({ template: 'REMINDER_NOT_ANSWERING' }));
    expect(publisher.orderUpdated).toHaveBeenCalled();
  });

  it('FAIL DAMAGED → RETURNED and creates a CREATED replacement order', async () => {
    const { order, actor } = await arrivedOrder();
    const updated = await service.apply(order.id, { type: 'FAIL', reason: 'DAMAGED' }, actor);

    expect(updated.status).toBe(OrderStatus.RETURNED);
    const replacement = await prisma.order.findFirst({ where: { parentOrderId: order.id } });
    expect(replacement).not.toBeNull();
    expect(replacement!.status).toBe(OrderStatus.CREATED);
    expect(replacement!.trackingToken).not.toBe(order.trackingToken);
  });

  it('records NOTIFY_FAILED but still changes status when the notifier rejects', async () => {
    const { order, actor } = await arrivedOrder();
    notifier.send.mockRejectedValue(new Error('twilio down'));

    const updated = await service.apply(order.id, { type: 'FAIL', reason: 'REFUSED' }, actor);

    expect(updated.status).toBe(OrderStatus.CANCELLED);
    const failed = await prisma.orderEvent.findMany({ where: { orderId: order.id, type: 'NOTIFY_FAILED' } });
    expect(failed).toHaveLength(1);
  });

  it('rejects an invalid action without writing an event', async () => {
    const { order, actor } = await arrivedOrder();
    const before = await prisma.orderEvent.count({ where: { orderId: order.id } });

    await expect(service.apply(order.id, { type: 'PICK_UP' }, actor)).rejects.toBeInstanceOf(InvalidTransitionError);

    expect(await prisma.orderEvent.count({ where: { orderId: order.id } })).toBe(before);
  });

  it('WRONG_ADDRESS sets a 15-minute address deadline', async () => {
    const { order, actor } = await arrivedOrder();
    const t0 = Date.now();
    const updated = await service.apply(order.id, { type: 'FAIL', reason: 'WRONG_ADDRESS' }, actor);
    const ms = updated.addressDeadline!.getTime() - t0;
    expect(ms).toBeGreaterThanOrEqual(900000 - 2000);
    expect(ms).toBeLessThanOrEqual(900000 + 2000);
    expect(timers.schedule).toHaveBeenCalledWith(order.id, 'ADDRESS_TIMEOUT', 900000);
  });
});
