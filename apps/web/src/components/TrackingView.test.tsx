import { act, render, screen } from '@testing-library/react';
import { TrackingView } from './TrackingView';

const base = {
  code: 'ORD-1234',
  customerName: 'Sara Ahmed',
  status: 'PICKED_UP',
  failureReason: null,
  address: 'King Fahd Rd, Riyadh',
  lat: null,
  lng: null,
  scheduledFor: null,
  addressDeadline: null,
  timeline: [
    { type: 'CREATED', status: 'CREATED', reason: null, createdAt: '2026-11-14T08:00:00Z' },
    { type: 'PICK_UP', status: 'PICKED_UP', reason: null, createdAt: '2026-11-14T09:00:00Z' },
  ],
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('TrackingView', () => {
  it('shows the order code, current status and every timeline stop', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, base)));
    render(<TrackingView token="tok" />);
    expect(await screen.findByText('ORD-1234')).toBeInTheDocument();
    expect(screen.getAllByText('On the way').length).toBeGreaterThan(0);
    expect(screen.getByText('Order received')).toBeInTheDocument();
  });

  it('explains an unknown link instead of crashing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(404, { statusCode: 404, message: 'Tracking link not found' })));
    render(<TrackingView token="nope" />);
    expect(await screen.findByText(/this tracking link doesn't match any order/i)).toBeInTheDocument();
  });

  it('keeps the last data and shows a banner when the server is unreachable, then recovers', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, base))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(json(200, { ...base, status: 'DELIVERED' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<TrackingView token="tok" pollMs={1000} />);
    expect(await screen.findByText('ORD-1234')).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.getByRole('alert')).toHaveTextContent(/can't reach the server/i);
    expect(screen.getByText('ORD-1234')).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getAllByText('Delivered').length).toBeGreaterThan(0);
  });
});
