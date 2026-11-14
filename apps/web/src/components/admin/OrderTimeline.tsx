'use client';

import { useEffect, useState } from 'react';
import type { AdminOrder } from '@/lib/live';
import { adminFetch } from '@/lib/session';
import { reasonLabel, statusLabel, statusTone } from '@/lib/status';

interface AdminEvent {
  id: string;
  type: string;
  status: string | null;
  reason: string | null;
  note: string | null;
  actorId: string | null;
  createdAt: string;
}

const EVENT: Record<string, string> = {
  CREATED: 'Order created',
  NOTIFY_FAILED: 'Message to customer failed',
  ASSIGN: 'Driver assigned',
  PICK_UP: 'Picked up',
  ARRIVE: 'Arrived at address',
  DELIVER: 'Delivered',
  FAIL: 'Delivery failed',
  ADDRESS_FIXED: 'Customer fixed the address',
  ADDRESS_TIMEOUT: 'Address window expired',
  RESCHEDULE_REQUESTED: 'Customer picked a new time',
  NOTIFIED: 'Message sent to customer',
  CALL_PROMPT: 'Driver asked to call the customer',
};

/** "ON_THE_WAY via console" -> "On the way (console)" */
function prettyNote(type: string, note: string | null) {
  if (!note || type !== 'NOTIFIED') return note;
  const [template, channel] = note.split(' via ');
  const words = template.toLowerCase().replace(/_/g, ' ');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}${channel ? ` (${channel})` : ''}`;
}

export function OrderTimeline({ order, onClose }: { order: AdminOrder; onClose: () => void }) {
  const [events, setEvents] = useState<AdminEvent[] | null>(null);

  // Refetch whenever the order changes live.
  useEffect(() => {
    let active = true;
    adminFetch<AdminEvent[]>(`/orders/${order.id}/timeline`)
      .then((e) => active && setEvents(e))
      .catch(() => active && setEvents([]));
    return () => {
      active = false;
    };
  }, [order.id, order.updatedAt]);

  return (
    <aside className="drawer" aria-label={`Timeline for ${order.code}`}>
      <div className="drawer-head">
        <div>
          <h2 className="panel-title">{order.code}</h2>
          <p className="muted">
            {order.customerName}, {order.customerPhone}
          </p>
        </div>
        <button className="btn btn-quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <p>{order.address}</p>
      <p>
        <a href={`/t/${order.trackingToken}`} target="_blank" rel="noreferrer">
          Open the customer&apos;s tracking page
        </a>
      </p>
      {events === null ? (
        <p className="muted">Loading…</p>
      ) : (
        <ol className="route">
          {events.map((e, i) => (
            <li key={e.id} className={`stop tone-${statusTone(e.status ?? '')}${i === events.length - 1 ? ' current' : ''}`}>
              <span className="stop-dot" aria-hidden />
              <div>
                <p className="stop-title">
                  {EVENT[e.type] ?? e.type}
                  {e.status ? `: ${statusLabel(e.status, 'ops')}` : ''}
                </p>
                {(e.reason || e.note) && <p className="stop-note">{[reasonLabel(e.reason), prettyNote(e.type, e.note)].filter(Boolean).join(', ')}</p>}
                <time className="stop-time" dateTime={e.createdAt}>
                  {new Date(e.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
