'use client';

import { AdminGuard } from '@/components/admin/AdminGuard';
import { OrdersBoard } from '@/components/admin/OrdersBoard';

export default function AdminHome() {
  return <AdminGuard>{(token) => <OrdersBoard token={token} />}</AdminGuard>;
}
