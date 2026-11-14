'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminFetch } from '@/lib/session';

const ASSIGNABLE = ['CREATED', 'RESCHEDULED'];

interface Props {
  orderId: string;
  status: string;
  drivers: { id: string; name: string }[];
  onAssigned: () => void;
}

export function AssignControl({ orderId, status, drivers, onAssigned }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!ASSIGNABLE.includes(status)) return null;

  async function assign(driverId: string) {
    if (!driverId) return;
    setBusy(true);
    setError('');
    try {
      await adminFetch(`/orders/${orderId}/assign`, { method: 'POST', body: JSON.stringify({ driverId }) });
      onAssigned();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not assign');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="assign">
      <select aria-label="Assign driver" defaultValue="" disabled={busy} onChange={(e) => assign(e.target.value)}>
        <option value="" disabled>Assign driver…</option>
        {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      {error && <span className="form-error" role="alert">{error}</span>}
    </span>
  );
}
