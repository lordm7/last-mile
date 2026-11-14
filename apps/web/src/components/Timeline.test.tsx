import { render, screen } from '@testing-library/react';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  it('confirms the chosen time instead of repeating "needs a new time"', () => {
    render(
      <Timeline
        events={[
          { type: 'FAIL', status: 'RESCHEDULED', reason: 'NOT_ANSWERING', createdAt: '2026-11-14T10:00:00Z' },
          { type: 'RESCHEDULE_REQUESTED', status: 'RESCHEDULED', reason: null, createdAt: '2026-11-14T10:05:00Z' },
        ]}
      />,
    );
    expect(screen.getAllByText('Needs a new time')).toHaveLength(1);
    expect(screen.getByText('New time confirmed')).toBeInTheDocument();
  });
});
