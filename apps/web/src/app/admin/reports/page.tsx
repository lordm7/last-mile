'use client';

import { useEffect, useState } from 'react';
import { AdminBar } from '@/components/admin/AdminBar';
import { AdminGuard } from '@/components/admin/AdminGuard';
import { BarChart } from '@/components/admin/BarChart';
import { adminFetch } from '@/lib/session';
import { reasonLabel } from '@/lib/status';

interface FailureReport {
  byReason: { reason: string; count: number }[];
  byDriver: { driverId: string; driverName: string; count: number }[];
}

const RANGES = [
  { key: '1', label: 'Today', days: 1 },
  { key: '7', label: 'Last 7 days', days: 7 },
  { key: '30', label: 'Last 30 days', days: 30 },
  { key: 'all', label: 'All time', days: 0 },
];

function since(days: number) {
  if (!days) return '';
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return `?from=${encodeURIComponent(d.toISOString())}`;
}

function Report() {
  const [range, setRange] = useState('7');
  const [data, setData] = useState<FailureReport | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const days = RANGES.find((r) => r.key === range)?.days ?? 0;
    setData(null);
    adminFetch<FailureReport>(`/reports/failures${since(days)}`)
      .then((d) => {
        setData(d);
        setError('');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the report'));
  }, [range]);

  const total = data?.byReason.reduce((s, r) => s + r.count, 0) ?? 0;
  const top = data && data.byReason.length > 0 && data.byReason[0].count > (data.byReason[1]?.count ?? 0) ? data.byReason[0] : undefined;

  return (
    <>
      <AdminBar />
      <main className="report">
        <div className="desk-head">
          <h1>Failure report</h1>
          <div className="filters" role="tablist" aria-label="Time range">
            {RANGES.map((r) => (
              <button key={r.key} role="tab" aria-selected={range === r.key} className="filter" onClick={() => setRange(r.key)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}
        {!data ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <div className="panel headline">
              <p className="total">{total}</p>
              <p className="muted">
                failed delivery attempt{total === 1 ? '' : 's'}
                {top ? `. Most common: ${reasonLabel(top.reason).toLowerCase()} (${top.count}).` : '.'}
              </p>
            </div>
            <div className="report-grid">
              <BarChart title="By reason" rows={data.byReason.map((r) => ({ label: reasonLabel(r.reason), value: r.count }))} />
              <BarChart title="By driver" rows={data.byDriver.map((r) => ({ label: r.driverName, value: r.count }))} />
            </div>
          </>
        )}
      </main>
    </>
  );
}

export default function ReportsPage() {
  return <AdminGuard>{() => <Report />}</AdminGuard>;
}
