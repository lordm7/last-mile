'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLiveOrders } from '@/lib/live';
import { adminFetch } from '@/lib/session';
import { reasonLabel, showsReason, statusLabel, statusTone } from '@/lib/status';
import { AdminBar } from './AdminBar';
import { AssignControl } from './AssignControl';
import { CreateOrderForm } from './CreateOrderForm';
import { OrderTimeline } from './OrderTimeline';

const ASSIGNABLE = ['CREATED', 'RESCHEDULED'];

const FILTERS: { key: string; label: string; match: (s: string) => boolean }[] = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'attention', label: 'Needs attention', match: (s) => ['CREATED', 'RESCHEDULED', 'ADDRESS_PENDING', 'AWAITING_CUSTOMER'].includes(s) },
  { key: 'moving', label: 'On the road', match: (s) => ['ASSIGNED', 'PICKED_UP', 'ARRIVED'].includes(s) },
  { key: 'closed', label: 'Closed', match: (s) => ['DELIVERED', 'RETURNED', 'CANCELLED'].includes(s) },
];

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString('en-GB');
}

type Driver = { id: string; name: string };

export function OrdersBoard({ token }: { token: string }) {
  const { orders, online, error, refresh } = useLiveOrders(token);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    adminFetch<Driver[]>('/drivers').then(setDrivers).catch(() => {});
  }, []);
  const driverName = useMemo(() => new Map(drivers.map((d) => [d.id, d.name])), [drivers]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, orders.filter((o) => f.match(o.status)).length])),
    [orders],
  );
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const visible = orders.filter((o) => active.match(o.status));
  const open = orders.find((o) => o.id === openId);

  return (
    <>
      <AdminBar online={online} />
      <main className="desk">
        <section className="desk-main" aria-labelledby="dl">
          <div className="desk-head">
            <h1 id="dl">Deliveries</h1>
            <div className="filters" role="tablist" aria-label="Filter deliveries">
              {FILTERS.map((f) => (
                <button key={f.key} role="tab" aria-selected={filter === f.key} className="filter" onClick={() => setFilter(f.key)}>
                  {f.label} <span className="count">{counts[f.key]}</span>
                </button>
              ))}
            </div>
          </div>
          {error && (
            <p className="banner" role="alert">
              {error}
            </p>
          )}
          <div className="table-wrap">
            <table className="orders">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Driver</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o.id} className={o.id === openId ? 'selected' : undefined}>
                    <td>
                      <button className="link" onClick={() => setOpenId(o.id)}>
                        {o.code}
                      </button>
                    </td>
                    <td>
                      {o.customerName}
                      <span className="sub">{o.address}</span>
                    </td>
                    <td>
                      <span className={`badge tone-${statusTone(o.status)}`}>{statusLabel(o.status, 'ops')}</span>
                      {o.failureReason && showsReason(o.status) && <span className="sub">{reasonLabel(o.failureReason)}</span>}
                    </td>
                    <td>
                      {ASSIGNABLE.includes(o.status) ? (
                        <AssignControl orderId={o.id} status={o.status} drivers={drivers} onAssigned={refresh} />
                      ) : o.driverId ? (
                        (driverName.get(o.driverId) ?? o.driver?.name ?? 'Unknown driver')
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td className="muted">{ago(o.updatedAt)}</td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty">
                      No orders here right now.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <div className="desk-side">
          {open ? <OrderTimeline order={open} onClose={() => setOpenId(null)} /> : <CreateOrderForm onCreated={refresh} />}
        </div>
      </main>
    </>
  );
}
