'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { ApiError, fixAddress } from '@/lib/api';

// Leaflet touches `window`, so the map only renders in the browser.
const MapPicker = dynamic(() => import('./MapPicker').then((m) => m.MapPicker), {
  ssr: false,
  loading: () => <div className="map" />,
});

const RIYADH = { lat: 24.7136, lng: 46.6753 };

function remaining(deadline: string, now: number) {
  return Math.max(0, new Date(deadline).getTime() - now);
}

function mmss(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  token: string;
  deadline: string;
  initial: { address: string; lat: number | null; lng: number | null };
  onDone: () => void;
}

export function AddressForm({ token, deadline, initial, onDone }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [address, setAddress] = useState(initial.address);
  // Without a known location we never send a guessed pin: the customer must place it.
  const [pin, setPin] = useState(
    initial.lat != null && initial.lng != null ? { lat: initial.lat, lng: initial.lng } : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const left = remaining(deadline, now);
  if (left === 0) {
    return (
      <div className="action">
        <h2>Address window closed</h2>
        <p>The time to change the address has ended. We&apos;ll send you a link to pick a new delivery time.</p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!pin) return;
      await fixAddress(token, { address: address.trim(), ...pin });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
      onDone();
    }
  }

  return (
    <form className="action" onSubmit={submit}>
      <h2>Fix your delivery address</h2>
      <p>
        The driver couldn&apos;t find the address. Send the right one within{' '}
        <span className="countdown" aria-live="off">{mmss(left)}</span> and they&apos;ll head there now.
      </p>
      <div className="field">
        <label htmlFor="addr">Address</label>
        <textarea id="addr" rows={2} required maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <p className="muted">{pin ? 'Drag the pin or tap the map to mark your door.' : 'Tap the map to mark your door.'}</p>
      <MapPicker lat={pin?.lat ?? RIYADH.lat} lng={pin?.lng ?? RIYADH.lng} placed={pin !== null} onChange={setPin} />
      <button className="btn" type="submit" disabled={busy || !address.trim() || !pin}>
        {busy ? 'Sending…' : 'Send new address'}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
