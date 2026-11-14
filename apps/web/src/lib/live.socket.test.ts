import { renderHook } from '@testing-library/react';
import { getToken, setToken, UNAUTHORIZED_EVENT } from './session';

const handlers: Record<string, (arg?: unknown) => void> = {};
vi.mock('socket.io-client', () => ({
  io: () => ({ on: (ev: string, fn: (arg?: unknown) => void) => { handlers[ev] = fn; }, disconnect: vi.fn() }),
}));

afterEach(() => vi.unstubAllGlobals());

describe('useLiveOrders session expiry', () => {
  it('signs the admin out when the server drops the socket (rejected token)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    const { useLiveOrders } = await import('./live');
    setToken('expired');
    const heard = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, heard);
    renderHook(() => useLiveOrders('expired'));
    handlers.disconnect('io server disconnect');
    expect(getToken()).toBeNull();
    expect(heard).toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, heard);
  });

  it('just shows offline on an ordinary network drop', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    const { useLiveOrders } = await import('./live');
    setToken('ok');
    renderHook(() => useLiveOrders('ok'));
    handlers.disconnect('transport close');
    expect(getToken()).toBe('ok');
  });
});
