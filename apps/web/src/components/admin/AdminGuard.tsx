'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getToken, UNAUTHORIZED_EVENT } from '@/lib/session';

/** Renders children only with a stored admin token; otherwise (or on a 401 later) sends the user to login. */
export function AdminGuard({ children }: { children: (token: string) => React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [token, setTokenState] = useState<string | null>(null);

  useEffect(() => {
    const t = getToken();
    if (!t) {
      router.replace(`/admin/login?next=${encodeURIComponent(path)}`);
      return;
    }
    setTokenState(t);
    const out = () => router.replace('/admin/login?expired=1');
    window.addEventListener(UNAUTHORIZED_EVENT, out);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, out);
  }, [router, path]);

  return token ? <>{children(token)}</> : null;
}
