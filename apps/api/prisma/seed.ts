import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();

const token = () => randomBytes(32).toString('base64url');

async function main() {
  const adminHash = await bcrypt.hash('admin123', 10);
  const driverHash = await bcrypt.hash('driver123', 10);

  await prisma.user.upsert({
    where: { phone: '+966500000001' },
    update: {},
    create: { name: 'Ops Admin', phone: '+966500000001', role: Role.ADMIN, passwordHash: adminHash },
  });
  const drivers = [
    { name: 'Khalid (Driver)', phone: '+966500000002' },
    { name: 'Omar (Driver)', phone: '+966500000003' },
  ];
  for (const d of drivers) {
    await prisma.user.upsert({
      where: { phone: d.phone },
      update: {},
      create: { ...d, role: Role.DRIVER, passwordHash: driverHash },
    });
  }

  const customers = [
    { customerName: 'Sara Ahmed', customerPhone: '+966511111111', address: 'King Fahd Rd, Al Olaya, Riyadh', lat: 24.6948, lng: 46.6853 },
    { customerName: 'Faisal Al-Harbi', customerPhone: '+966522222222', address: 'Tahlia St, Al Sulimaniyah, Riyadh', lat: 24.7004, lng: 46.6829 },
    { customerName: 'Noura Saleh', customerPhone: '+966533333333', address: 'Prince Sultan Rd, Jeddah', lat: 21.5810, lng: 39.1653 },
    { customerName: 'Abdullah Omar', customerPhone: '+966544444444', address: 'Al Malqa, Riyadh', lat: 24.8064, lng: 46.6136 },
    { customerName: 'Huda Nasser', customerPhone: '+966555555555', address: 'Al Khobar Corniche, Khobar', lat: 26.2946, lng: 50.2207 },
  ];
  for (let i = 0; i < customers.length; i++) {
    const code = `ORD-${String(1001 + i)}`;
    await prisma.order.upsert({
      where: { code },
      update: {},
      create: { ...customers[i], code, trackingToken: token() },
    });
  }
  console.log('Seeded: 1 admin, 2 drivers, 5 orders');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
