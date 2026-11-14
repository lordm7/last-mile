import { INestApplication } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';

export interface Users {
  admin: { id: string; token: string };
  driverA: { id: string; token: string };
  driverB: { id: string; token: string };
}

/** Truncates the DB and creates an admin + two drivers, returning their ids and JWTs. */
export async function seedUsers(app: INestApplication): Promise<Users> {
  const prisma = app.get(PrismaService);
  await prisma.$executeRawUnsafe('TRUNCATE "OrderEvent", "Order", "User" CASCADE');
  const hash = await bcrypt.hash('pass1234', 4);
  const mk = (name: string, phone: string, role: Role) =>
    prisma.user.create({ data: { name, phone, role, passwordHash: hash } });
  const [admin, a, b] = await Promise.all([
    mk('Admin', '+966500000001', Role.ADMIN),
    mk('Driver A', '+966500000002', Role.DRIVER),
    mk('Driver B', '+966500000003', Role.DRIVER),
  ]);
  const login = async (phone: string) =>
    (await request(app.getHttpServer()).post('/auth/login').send({ phone, password: 'pass1234' }).expect(200)).body
      .accessToken as string;
  return {
    admin: { id: admin.id, token: await login(admin.phone) },
    driverA: { id: a.id, token: await login(a.phone) },
    driverB: { id: b.id, token: await login(b.phone) },
  };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export const newOrder = {
  customerName: 'Sara Ahmed',
  customerPhone: '+966511111111',
  address: 'King Fahd Rd, Riyadh',
  lat: 24.69,
  lng: 46.68,
};
