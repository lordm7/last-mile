'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminFetch } from '@/lib/session';

const EMPTY = { customerName: '', customerPhone: '', address: '' };

export function CreateOrderForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminFetch('/orders', { method: 'POST', body: JSON.stringify(form) });
      setForm(EMPTY);
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the order');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel create" onSubmit={submit}>
      <h2 className="panel-title">New order</h2>
      <div className="field">
        <label htmlFor="cn">Customer name</label>
        <input id="cn" required maxLength={120} value={form.customerName} onChange={set('customerName')} />
      </div>
      <div className="field">
        <label htmlFor="cp">Phone</label>
        <input id="cp" required inputMode="tel" placeholder="+9665XXXXXXXX" value={form.customerPhone} onChange={set('customerPhone')} />
      </div>
      <div className="field">
        <label htmlFor="ca">Address</label>
        <input id="ca" required maxLength={300} value={form.address} onChange={set('address')} />
      </div>
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create order'}</button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
