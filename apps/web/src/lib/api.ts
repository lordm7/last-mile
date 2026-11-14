export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError("Can't reach the server", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body?.message;
    throw new ApiError(Array.isArray(msg) ? msg.join(', ') : msg || res.statusText || 'Request failed', res.status);
  }
  return body as T;
}

export interface TimelineEvent {
  type: string;
  status: string | null;
  reason: string | null;
  createdAt: string;
}

export interface Tracking {
  code: string;
  customerName: string;
  status: string;
  failureReason: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  scheduledFor: string | null;
  addressDeadline: string | null;
  timeline: TimelineEvent[];
}

const enc = encodeURIComponent;

export const getTracking = (token: string) => apiFetch<Tracking>(`/t/${enc(token)}`);

export const reschedule = (token: string, slot: string) =>
  apiFetch<{ status: string; scheduledFor: string }>(`/t/${enc(token)}/reschedule`, {
    method: 'POST',
    body: JSON.stringify({ slot }),
  });

export const fixAddress = (token: string, input: { address: string; lat: number; lng: number }) =>
  apiFetch<{ status: string; address: string }>(`/t/${enc(token)}/address`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
