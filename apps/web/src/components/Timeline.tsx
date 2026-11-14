import type { TimelineEvent } from '@/lib/api';
import { reasonLabel, statusLabel, statusTone } from '@/lib/status';

/** Events whose meaning isn't captured by the status they leave the order in. */
const EVENT_LABEL: Record<string, string> = { RESCHEDULE_REQUESTED: 'New time confirmed' };

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/** The order's history drawn as a route: one stop per status change, newest at the bottom. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol className="route">
      {events.map((e, i) => {
        const last = i === events.length - 1;
        return (
          <li key={`${e.createdAt}-${i}`} className={`stop tone-${statusTone(e.status ?? '')}${last ? ' current' : ''}`}>
            <span className="stop-dot" aria-hidden />
            <div>
              <p className="stop-title">{EVENT_LABEL[e.type] ?? statusLabel(e.status ?? e.type)}</p>
              {e.reason && <p className="stop-note">{reasonLabel(e.reason)}</p>}
              <time className="stop-time" dateTime={e.createdAt}>{time(e.createdAt)}</time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
