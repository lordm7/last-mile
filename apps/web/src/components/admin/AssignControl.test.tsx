import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignControl } from './AssignControl';

const drivers = [{ id: 'd1', name: 'Driver A' }, { id: 'd2', name: 'Driver B' }];
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('AssignControl', () => {
  it.each(['CREATED', 'RESCHEDULED'])('offers assignment for %s orders', (status) => {
    render(<AssignControl orderId="o1" status={status} drivers={drivers} onAssigned={() => {}} />);
    expect(screen.getByRole('combobox', { name: /assign driver/i })).toBeInTheDocument();
  });

  it.each(['ASSIGNED', 'PICKED_UP', 'DELIVERED', 'ADDRESS_PENDING'])('offers nothing for %s orders', (status) => {
    render(<AssignControl orderId="o1" status={status} drivers={drivers} onAssigned={() => {}} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('assigns the chosen driver', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { id: 'o1', status: 'ASSIGNED' }));
    vi.stubGlobal('fetch', fetchMock);
    const onAssigned = vi.fn();
    render(<AssignControl orderId="o1" status="CREATED" drivers={drivers} onAssigned={onAssigned} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /assign driver/i }), 'd2');
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/orders\/o1\/assign$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ driverId: 'd2' });
    expect(onAssigned).toHaveBeenCalled();
  });
});
