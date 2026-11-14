'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { setToken } from '@/lib/session';

interface LoginResponse {
  accessToken: string;
  user: { role: string };
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(params.get('expired') ? 'Your session ended. Sign in again.' : '');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) });
      if (res.user.role !== 'ADMIN') throw new ApiError('This account is for drivers. Use the driver app instead.', 403);
      setToken(res.accessToken);
      const next = params.get('next');
      router.replace(next?.startsWith('/admin') ? next : '/admin');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed');
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <span className="label-strip" aria-hidden />
      <h1>Operations sign-in</h1>
      <div className="field">
        <label htmlFor="ph">Phone</label>
        <input id="ph" required inputMode="tel" autoComplete="username" placeholder="+9665XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pw">Password</label>
        <input id="pw" required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="login-wrap">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
