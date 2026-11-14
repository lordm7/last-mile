import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateOrderForm } from './CreateOrderForm';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

async function fill() {
  await userEvent.type(screen.getByLabelText(/customer name/i), 'Huda Saleh');
  await userEvent.type(screen.getByLabelText(/phone/i), '0551234567');
  await userEvent.type(screen.getByLabelText(/^address/i), 'Olaya St 12, Riyadh');
}

describe('CreateOrderForm', () => {
  it('creates the order and resets', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { id: 'x', code: 'ORD-9' }));
    vi.stubGlobal('fetch', fetchMock);
    const onCreated = vi.fn();
    render(<CreateOrderForm onCreated={onCreated} />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: /create order/i }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      customerName: 'Huda Saleh',
      customerPhone: '0551234567',
      address: 'Olaya St 12, Riyadh',
    });
    expect(onCreated).toHaveBeenCalled();
    expect(screen.getByLabelText(/customer name/i)).toHaveValue('');
  });

  it('shows the API validation message and keeps the input', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(400, { message: ['customerPhone must be E.164, e.g. +966511111111'] })));
    render(<CreateOrderForm onCreated={() => {}} />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: /create order/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('customerPhone must be E.164');
    expect(screen.getByLabelText(/customer name/i)).toHaveValue('Huda Saleh');
  });
});
