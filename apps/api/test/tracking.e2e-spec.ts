import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderEventsPublisher } from '../src/realtime/publisher';
import { auth, newOrder, seedUsers, Users } from './fixtures';
import { createTestApp } from './helpers';

describe('Public tracking (e2e)', () => {
  let app: INestApplication;
  let u: Users;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    u = await seedUsers(app);
  });

  /** Creates an order, assigns it to driver A, and drives it to ARRIVED. Returns id + token. */
  async function arrived() {
    const { body } = await http().post('/orders').set(auth(u.admin.token)).send(newOrder).expect(201);
    await http().post(`/orders/${body.id}/assign`).set(auth(u.admin.token)).send({ driverId: u.driverA.id });
    const d = auth(u.driverA.token);
    await http().post(`/orders/${body.id}/pickup`).set(d).expect(201);
    await http().post(`/orders/${body.id}/arrive`).set(d).expect(201);
    return { id: body.id as string, token: body.trackingToken as string };
  }

  async function failWith(id: string, reason: string) {
    await http().post(`/orders/${id}/fail`).set(auth(u.driverA.token)).send({ reason }).expect(201);
  }

  it('unknown token → 404', async () => {
    await http().get('/t/does-not-exist').expect(404);
  });

  it('returns order status and timeline without phone numbers or driver id', async () => {
    const { token } = await arrived();
    const res = await http().get(`/t/${token}`).expect(200);
    expect(res.body).toMatchObject({ code: expect.any(String), status: 'ARRIVED', customerName: 'Sara Ahmed' });
    expect(res.body).not.toHaveProperty('customerPhone');
    expect(res.body).not.toHaveProperty('driverId');
    expect(res.body.timeline.map((e: { status: string }) => e.status)).toEqual([
      'CREATED',
      'ASSIGNED',
      'PICKED_UP',
      'ARRIVED',
    ]);
  });

  it('reschedule on a DELIVERED order → 409', async () => {
    const { id, token } = await arrived();
    await http().post(`/orders/${id}/deliver`).set(auth(u.driverA.token)).expect(201);
    const slot = new Date(Date.now() + 86400000).toISOString();
    await http().post(`/t/${token}/reschedule`).send({ slot }).expect(409);
  });

  it('reschedule with a past slot → 400', async () => {
    const { id, token } = await arrived();
    await failWith(id, 'NOT_ANSWERING');
    await failWith(id, 'NOT_ANSWERING'); // second attempt → RESCHEDULED
    const slot = new Date(Date.now() - 60000).toISOString();
    await http().post(`/t/${token}/reschedule`).send({ slot }).expect(400);
  });

  it('reschedule with a valid slot sets scheduledFor', async () => {
    const { id, token } = await arrived();
    await failWith(id, 'NOT_ANSWERING');
    await failWith(id, 'NOT_ANSWERING');
    const slot = new Date(Date.now() + 2 * 86400000).toISOString();
    const res = await http().post(`/t/${token}/reschedule`).send({ slot }).expect(201);
    expect(new Date(res.body.scheduledFor).toISOString()).toBe(slot);
  });

  async function rescheduled() {
    const o = await arrived();
    await failWith(o.id, 'NOT_ANSWERING');
    await failWith(o.id, 'NOT_ANSWERING');
    return o;
  }

  it('picking a slot pushes the change to the live dashboard', async () => {
    const { id, token } = await rescheduled();
    const spy = jest.spyOn(app.get(OrderEventsPublisher), 'orderUpdated');
    const slot = new Date(Date.now() + 86400000).toISOString();
    await http().post(`/t/${token}/reschedule`).send({ slot }).expect(201);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ id, scheduledFor: new Date(slot) }));
    spy.mockRestore();
  });

  it('keeps the chosen slot when the order is reassigned, and clears it on the next reschedule', async () => {
    const { id, token } = await rescheduled();
    const slot = new Date(Date.now() + 86400000).toISOString();
    await http().post(`/t/${token}/reschedule`).send({ slot }).expect(201);
    const assigned = await http().post(`/orders/${id}/assign`).set(auth(u.admin.token)).send({ driverId: u.driverA.id }).expect(201);
    expect(new Date(assigned.body.scheduledFor).toISOString()).toBe(slot);

    const d = auth(u.driverA.token);
    await http().post(`/orders/${id}/pickup`).set(d).expect(201);
    await http().post(`/orders/${id}/arrive`).set(d).expect(201);
    await failWith(id, 'NOT_ANSWERING');
    await failWith(id, 'NOT_ANSWERING');
    expect((await prisma.order.findUniqueOrThrow({ where: { id } })).scheduledFor).toBeNull();
  });

  it('refuses a slot if the order left RESCHEDULED between the check and the write', async () => {
    const { id, token } = await rescheduled();
    await http().post(`/orders/${id}/assign`).set(auth(u.admin.token)).send({ driverId: u.driverA.id }).expect(201);
    const real = await prisma.order.findUniqueOrThrow({ where: { id } });
    // The controller's first read still sees the old status (as if the admin assigned a moment later).
    const spy = jest.spyOn(prisma.order, 'findUnique').mockResolvedValueOnce({ ...real, status: 'RESCHEDULED' } as never);
    const slot = new Date(Date.now() + 86400000).toISOString();
    await http().post(`/t/${token}/reschedule`).send({ slot }).expect(409);
    spy.mockRestore();
    expect((await prisma.order.findUniqueOrThrow({ where: { id } })).scheduledFor).toBeNull();
  });

  it('fixing the address after the deadline → 409', async () => {
    const { id, token } = await arrived();
    await failWith(id, 'WRONG_ADDRESS');
    await prisma.order.update({ where: { id }, data: { addressDeadline: new Date(Date.now() - 1000) } });
    await http().post(`/t/${token}/address`).send({ address: 'New St 5', lat: 24.7, lng: 46.7 }).expect(409);
  });

  it('a valid address fix puts the order back to PICKED_UP with the new address', async () => {
    const { id, token } = await arrived();
    await failWith(id, 'WRONG_ADDRESS');
    const res = await http().post(`/t/${token}/address`).send({ address: 'New St 5', lat: 24.7, lng: 46.7 }).expect(201);
    expect(res.body.status).toBe('PICKED_UP');
    const order = await prisma.order.findUniqueOrThrow({ where: { id } });
    expect(order.address).toBe('New St 5');
    expect(order.addressDeadline).toBeNull();
  });
});
