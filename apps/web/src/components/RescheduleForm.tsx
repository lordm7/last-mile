'use client';

import { useMemo, useState } from 'react';
import { ApiError, reschedule } from '@/lib/api';
import { nextSlots } from '@/lib/slots';

export function RescheduleForm({ token, onDone }: { token: string; onDone: () => void }) {
  const slots = useMemo(() => nextSlots(new Date()), []);
  const [slot, setSlot] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await reschedule(token, slot);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
      onDone();
    }
  }

  return (
    <form className="action" onSubmit={submit}>
      <h2>Pick a new delivery time</h2>
      <p>We couldn&apos;t reach you. Choose a time that suits you and the driver will come back then.</p>
      <fieldset className="slots">
        <legend className="muted">Available times</legend>
        {slots.map((s) => (
          <label key={s.iso} className="slot">
            <input type="radio" name="slot" value={s.iso} checked={slot === s.iso} onChange={() => setSlot(s.iso)} />
            {s.label}
          </label>
        ))}
      </fieldset>
      <button className="btn" type="submit" disabled={!slot || busy}>
        {busy ? 'Saving…' : 'Confirm new time'}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
