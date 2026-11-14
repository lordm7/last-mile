import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RescheduleForm } from './RescheduleForm';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('RescheduleForm', () => {
  it('posts the chosen slot and reports success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(201, { status: 'RESCHEDULED', scheduledFor: 'x' }));
    vi.stubGlobal('fetch', fetchMock);
    const onDone = vi.fn();
    render(<RescheduleForm token="tok" onDone={onDone} />);
    const radios = screen.getAllByRole('radio');
    await userEvent.click(radios[1]);
    await userEvent.click(screen.getByRole('button', { name: /confirm new time/i }));
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body).slot;
    expect(sent).toBe((radios[1] as HTMLInputElement).value);
    expect(onDone).toHaveBeenCalled();
  });

  it('keeps the button disabled until a slot is chosen', () => {
    render(<RescheduleForm token="tok" onDone={() => {}} />);
    expect(screen.getByRole('button', { name: /confirm new time/i })).toBeDisabled();
  });

  it('shows the API message when the order changed meanwhile', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(409, { message: 'This order cannot be rescheduled right now' })));
    const onDone = vi.fn();
    render(<RescheduleForm token="tok" onDone={onDone} />);
    await userEvent.click(screen.getAllByRole('radio')[0]);
    await userEvent.click(screen.getByRole('button', { name: /confirm new time/i }));
    expect(await screen.findByText('This order cannot be rescheduled right now')).toBeInTheDocument();
    expect(onDone).toHaveBeenCalled(); // refetch so the page shows the real state
  });
});
