'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearToken } from '@/lib/session';

const LINKS = [
  { href: '/admin', label: 'Deliveries' },
  { href: '/admin/reports', label: 'Failure report' },
];

export function AdminBar({ online }: { online?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  return (
    <header className="bar">
      <span className="bar-brand">
        <span className="bar-mark" aria-hidden />
        Last Mile
      </span>
      <nav className="bar-nav">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      {online !== undefined && (
        <span className={`live ${online ? 'on' : 'off'}`}>{online ? 'Live' : 'Offline, reconnecting'}</span>
      )}
      <button
        className="btn btn-quiet bar-out"
        onClick={() => {
          clearToken();
          router.replace('/admin/login');
        }}
      >
        Sign out
      </button>
    </header>
  );
}
