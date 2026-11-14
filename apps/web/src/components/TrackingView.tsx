'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, getTracking, type Tracking } from '@/lib/api';
import { reasonLabel, statusLabel, statusTone } from '@/lib/status';
import { Timeline } from './Timeline';
import { ActionPanel } from './ActionPanel';

type State =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; data: Tracking; offline: boolean };

export function TrackingView({ token, pollMs = 10_000 }: { token: string; pollMs?: number }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async () => {
    try {
      const data = await getTracking(token);
      setState({ kind: 'ready', data, offline: false });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return setState({ kind: 'missing' });
      setState((s) => (s.kind === 'ready' ? { ...s, offline: true } : s));
    }
  }, [token]);

  useEffect(() => {
    void load();
    const id = setInterval(load, pollMs);
    return () => clearInterval(id);
  }, [load, pollMs]);

  if (state.kind === 'loading') return <main className="track"><p className="muted">Loading your delivery…</p></main>;
  if (state.kind === 'missing') {
    return (
      <main className="track">
        <h1 className="track-title">Link not found</h1>
        <p>This tracking link doesn&apos;t match any order. Check the latest message from us and open the link from there.</p>
      </main>
    );
  }

  const { data, offline } = state;
  const tone = statusTone(data.status);
  return (
    <main className="track">
      {offline && <p role="alert" className="banner">Can&apos;t reach the server. Showing the last update; retrying.</p>}
      <header className="label">
        <span className="label-strip" aria-hidden />
        <p className="label-for">Delivery for {data.customerName}</p>
        <p className="label-code">{data.code}</p>
        <p className={`badge tone-${tone}`}>{statusLabel(data.status)}</p>
        {data.failureReason && <p className="label-reason">{reasonLabel(data.failureReason)}</p>}
        <dl className="label-facts">
          <div><dt>Address</dt><dd>{data.address}</dd></div>
          {data.scheduledFor && (
            <div><dt>New delivery time</dt><dd>{new Date(data.scheduledFor).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
          )}
        </dl>
      </header>
      <ActionPanel token={token} data={data} onDone={load} />
      <section aria-labelledby="hist">
        <h2 id="hist" className="section-title">Progress</h2>
        <Timeline events={data.timeline} />
      </section>
    </main>
  );
}
