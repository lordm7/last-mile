import { ApiError, apiFetch } from './api';

const KEY = 'lastmile.admin.token';
export const UNAUTHORIZED_EVENT = 'lastmile:unauthorized';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return storage()?.getItem(KEY) ?? null;
}

export function setToken(token: string) {
  storage()?.setItem(KEY, token);
}

export function clearToken() {
  storage()?.removeItem(KEY);
}

/** Authenticated admin request. A 401 means the session is over: forget the token and tell the shell. */
export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await apiFetch<T>(path, { ...init, token: getToken() ?? undefined });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      clearToken();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw e;
  }
}
