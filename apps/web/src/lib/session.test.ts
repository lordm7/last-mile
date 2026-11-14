import { adminFetch, clearToken, getToken, setToken, UNAUTHORIZED_EVENT } from './session';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  clearToken();
});

describe('admin session', () => {
  it('stores and clears the token', () => {
    expect(getToken()).toBeNull();
    setToken('abc');
    expect(getToken()).toBe('abc');
    clearToken();
    expect(getToken()).toBeNull();
  });

  it('sends the stored token with requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, []));
    vi.stubGlobal('fetch', fetchMock);
    setToken('abc');
    await adminFetch('/orders');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer abc');
  });

  it('drops the token and announces sign-out on 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(401, { message: 'Unauthorized' })));
    const heard = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, heard);
    setToken('expired');
    await expect(adminFetch('/orders')).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
    expect(heard).toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, heard);
  });
});
