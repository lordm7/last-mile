import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { auth, newOrder, seedUsers, Users } from './fixtures';
import { createTestApp } from './helpers';

describe('Orders API (e2e)', () => {
  let app: INestApplication;
  let u: Users;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    u = await seedUsers(app);
  });

  async function createAssigned(driverId = u.driverA.id) {
    const created = await http().post('/orders').set(auth(u.admin.token)).send(newOrder).expect(201);
    await http().post(`/orders/${created.body.id}/assign`).set(auth(u.admin.token)).send({ driverId }).expect(201);
    return created.body.id as string;
  }

  it('rejects a wrong password with 401', async () => {
    await http().post('/auth/login').send({ phone: '+966500000001', password: 'nope' }).expect(401);
  });

  it('forbids a driver from creating orders', async () => {
    await http().post('/orders').set(auth(u.driverA.token)).send(newOrder).expect(403);
  });

  it('requires a token', async () => {
    await http().get('/orders').expect(401);
  });

  it('runs the happy path create → assign → pickup → arrive → deliver', async () => {
    const id = await createAssigned();
    const d = auth(u.driverA.token);
    await http().post(`/orders/${id}/pickup`).set(d).expect(201);
    await http().post(`/orders/${id}/arrive`).set(d).expect(201);
    const res = await http().post(`/orders/${id}/deliver`).set(d).expect(201);
    expect(res.body.status).toBe('DELIVERED');

    const timeline = await http().get(`/orders/${id}/timeline`).set(auth(u.admin.token)).expect(200);
    const statuses = timeline.body.filter((e: { status: string | null }) => e.status).map((e: { status: string }) => e.status);
    expect(statuses).toEqual(['CREATED', 'ASSIGNED', 'PICKED_UP', 'ARRIVED', 'DELIVERED']);
  });

  it('returns 409 with the current status on a double-tapped arrive', async () => {
    const id = await createAssigned();
    const d = auth(u.driverA.token);
    await http().post(`/orders/${id}/pickup`).set(d).expect(201);
    await http().post(`/orders/${id}/arrive`).set(d).expect(201);
    const res = await http().post(`/orders/${id}/arrive`).set(d).expect(409);
    expect(res.body).toMatchObject({ error: 'INVALID_TRANSITION', currentStatus: 'ARRIVED' });
  });

  it("forbids driver B from acting on driver A's order", async () => {
    const id = await createAssigned(u.driverA.id);
    await http().post(`/orders/${id}/pickup`).set(auth(u.driverB.token)).expect(403);
  });

  it('rejects a non-E.164 phone number with 400', async () => {
    await http()
      .post('/orders')
      .set(auth(u.admin.token))
      .send({ ...newOrder, customerPhone: '0500000000' })
      .expect(400);
  });

  it('rejects an unknown failure reason with 400', async () => {
    const id = await createAssigned();
    const d = auth(u.driverA.token);
    await http().post(`/orders/${id}/pickup`).set(d).expect(201);
    await http().post(`/orders/${id}/arrive`).set(d).expect(201);
    await http().post(`/orders/${id}/fail`).set(d).send({ reason: 'ALIENS' }).expect(400);
  });

  it("lists only the driver's own active orders", async () => {
    const mine = await createAssigned(u.driverA.id);
    await createAssigned(u.driverB.id);
    const res = await http().get('/driver/orders').set(auth(u.driverA.token)).expect(200);
    expect(res.body.map((o: { id: string }) => o.id)).toEqual([mine]);
  });

  it('lists drivers for the admin', async () => {
    const res = await http().get('/drivers').set(auth(u.admin.token)).expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).not.toHaveProperty('passwordHash');
  });
});
