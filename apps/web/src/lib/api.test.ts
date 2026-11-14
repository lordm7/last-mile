import { ApiError, apiFetch, reschedule } from './api';

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('apiFetch', () => {
  it('returns parsed JSON on success', async () => {
    mockFetch(200, { status: 'ok' });
    await expect(apiFetch('/health')).resolves.toEqual({ status: 'ok' });
  });
  it('throws ApiError carrying the status and API message', async () => {
    mockFetch(409, { statusCode: 409, message: 'This order cannot be rescheduled right now' });
    const err = await apiFetch<never>('/t/x/reschedule', { method: 'POST' }).catch((e: ApiError) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.message).toBe('This order cannot be rescheduled right now');
  });
  it('joins validation message arrays', async () => {
    mockFetch(400, { statusCode: 400, message: ['a is bad', 'b is bad'] });
    await expect(apiFetch('/x')).rejects.toThrow('a is bad, b is bad');
  });
  it('sends the bearer token when given', async () => {
    const fn = mockFetch(200, {});
    await apiFetch('/orders', { token: 'abc' });
    expect(fn.mock.calls[0][1].headers.Authorization).toBe('Bearer abc');
  });
});

describe('reschedule', () => {
  it('posts the slot to the token endpoint', async () => {
    const fn = mockFetch(201, { status: 'RESCHEDULED' });
    await reschedule('tok', '2026-11-15T09:00:00.000Z');
    expect(fn.mock.calls[0][0]).toMatch(/\/t\/tok\/reschedule$/);
    expect(JSON.parse(fn.mock.calls[0][1].body)).toEqual({ slot: '2026-11-15T09:00:00.000Z' });
  });
});
