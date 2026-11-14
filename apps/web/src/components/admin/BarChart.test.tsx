import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BarChart } from './BarChart';

const rows = [
  { label: 'Customer not answering', value: 8 },
  { label: 'Address problem', value: 4 },
  { label: 'Item damaged', value: 2 },
];

describe('BarChart', () => {
  it('scales each bar to the largest value', () => {
    render(<BarChart title="By reason" rows={rows} />);
    const bars = screen.getAllByTestId('bar');
    expect(bars.map((b) => b.style.width)).toEqual(['100%', '50%', '25%']);
  });

  it('labels every bar with its name and count', () => {
    render(<BarChart title="By reason" rows={rows} />);
    const item = within(screen.getByRole('list')).getByText('Address problem').closest('li')!;
    expect(within(item).getByText('4')).toBeInTheDocument();
  });

  it('shows the share of the total on hover', async () => {
    render(<BarChart title="By reason" rows={rows} />);
    await userEvent.hover(within(screen.getByRole('list')).getByText('Item damaged').closest('li')!);
    expect(screen.getByRole('tooltip')).toHaveTextContent('2 failures, 14% of all');
  });

  it('offers the same numbers as a table', async () => {
    render(<BarChart title="By reason" rows={rows} />);
    await userEvent.click(screen.getByText(/show as table/i));
    expect(screen.getByRole('table')).toHaveTextContent('Customer not answering8');
  });

  it('explains an empty period instead of drawing nothing', () => {
    render(<BarChart title="By reason" rows={[]} />);
    expect(screen.getByText(/no failed deliveries in this period/i)).toBeInTheDocument();
    expect(screen.queryAllByTestId('bar')).toHaveLength(0);
  });
});
