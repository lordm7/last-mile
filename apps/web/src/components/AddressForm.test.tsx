import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddressForm } from './AddressForm';

vi.mock('./MapPicker', () => ({
  MapPicker: ({ onChange }: { onChange: (p: { lat: number; lng: number }) => void }) => (
    <button type="button" onClick={() => onChange({ lat: 21.58, lng: 39.16 })}>drop pin</button>
  ),
}));
vi.mock('next/dynamic', () => ({
  default: () => (props: { onChange: (p: { lat: number; lng: number }) => void }) => (
    <button type="button" onClick={() => props.onChange({ lat: 21.58, lng: 39.16 })}>drop pin</button>
  ),
}));

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

const future = () => new Date(Date.now() + 10 * 60_000).toISOString();

describe('AddressForm', () => {
  it('posts the typed address with the pin coordinates', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { status: 'PICKED_UP', address: 'New' }));
    vi.stubGlobal('fetch', fetchMock);
    const onDone = vi.fn();
    render(<AddressForm token="tok" deadline={future()} initial={{ address: 'Old st', lat: 24.7, lng: 46.6 }} onDone={onDone} />);
    const input = screen.getByLabelText(/address/i);
    await userEvent.clear(input);
    await userEvent.type(input, 'Olaya St 12, Riyadh');
    await userEvent.click(screen.getByRole('button', { name: /send new address/i }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ address: 'Olaya St 12, Riyadh', lat: 24.7, lng: 46.6 });
    expect(onDone).toHaveBeenCalled();
  });

  it('waits for the customer to place the pin when the order has no location yet', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { status: 'PICKED_UP', address: 'x' }));
    vi.stubGlobal('fetch', fetchMock);
    render(<AddressForm token="tok" deadline={future()} initial={{ address: 'Prince Sultan Rd, Jeddah', lat: null, lng: null }} onDone={() => {}} />);
    const send = screen.getByRole('button', { name: /send new address/i });
    expect(send).toBeDisabled();
    expect(screen.getByText(/tap the map to mark your door/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'drop pin' }));
    await userEvent.click(send);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ lat: 21.58, lng: 39.16 });
  });

  it('shows a countdown while the window is open', () => {
    render(<AddressForm token="tok" deadline={future()} initial={{ address: '', lat: null, lng: null }} onDone={() => {}} />);
    expect(screen.getByText(/\d+:\d\d/)).toBeInTheDocument();
  });

  it('closes the form once the deadline has passed', () => {
    const past = new Date(Date.now() - 1000).toISOString();
    render(<AddressForm token="tok" deadline={past} initial={{ address: '', lat: null, lng: null }} onDone={() => {}} />);
    expect(screen.getByText(/the time to change the address has ended/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send new address/i })).not.toBeInTheDocument();
  });
});
