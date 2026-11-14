import { INestApplication } from '@nestjs/common';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { OrderEventsPublisher } from '../src/realtime/publisher';
import { auth, newOrder, seedUsers, Users } from './fixtures';
import { createTestApp } from './helpers';

describe('Reports + realtime (e2e)', () => {
  let app: INestApplication;
  let u: Users;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0);
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    u = await seedUsers(app);
  });

  async function failedOrder(reason: string) {
    const { body } = await http().post('/orders').set(auth(u.admin.token)).send(newOrder).expect(201);
    await http().post(`/orders/${body.id}/assign`).set(auth(u.admin.token)).send({ driverId: u.driverA.id });
    const d = auth(u.driverA.token);
    await http().post(`/orders/${body.id}/pickup`).set(d);
    await http().post(`/orders/${body.id}/arrive`).set(d);
    await http().post(`/orders/${body.id}/fail`).set(d).send({ reason }).expect(201);
  }

  it('counts failures by reason and by driver', async () => {
    await failedOrder('DAMAGED');
    await failedOrder('DAMAGED');
    await failedOrder('REFUSED');
    const res = await http().get('/reports/failures').set(auth(u.admin.token)).expect(200);
    expect(res.body.byReason).toEqual(
      expect.arrayContaining([
        { reason: 'DAMAGED', count: 2 },
        { reason: 'REFUSED', count: 1 },
      ]),
    );
    expect(res.body.byDriver).toEqual([{ driverId: u.driverA.id, driverName: 'Driver A', count: 3 }]);
  });

  it('is admin-only', async () => {
    await http().get('/reports/failures').set(auth(u.driverA.token)).expect(403);
  });

  it('delivers driver.callPrompt only to the targeted driver', async () => {
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const connect = (token: string) =>
      new Promise<Socket>((resolve, reject) => {
        const s = io(`http://localhost:${port}/live`, { auth: { token }, transports: ['websocket'] });
        s.on('ready', () => resolve(s));
        s.on('connect_error', reject);
      });
    const a = await connect(u.driverA.token);
    const b = await connect(u.driverB.token);
    const gotA = new Promise((resolve) => a.on('driver.callPrompt', resolve));
    const gotB = jest.fn();
    b.on('driver.callPrompt', gotB);

    app.get(OrderEventsPublisher).callPrompt(u.driverA.id, { id: 'o1', code: 'ORD-1' } as never);

    await expect(gotA).resolves.toMatchObject({ id: 'o1' });
    await new Promise((r) => setTimeout(r, 200));
    expect(gotB).not.toHaveBeenCalled();
    a.close();
    b.close();
  });

  it('rejects a socket without a valid token', async () => {
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const s = io(`http://localhost:${port}/live`, { auth: { token: 'bad' }, transports: ['websocket'] });
    await new Promise<void>((resolve) => s.on('disconnect', () => resolve()));
    s.close();
  });
});
