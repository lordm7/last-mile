export interface Slot {
  iso: string;
  label: string;
}

const FIRST_HOUR = 9;
const LAST_START_HOUR = 19; // last slot 19:00–21:00
const SLOT_HOURS = 2;
const MIN_LEAD_MS = 3600_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** Two-hour delivery windows (local time) starting at least one hour from `now`, over the next `days` days. */
export function nextSlots(now: Date, days = 3): Slot[] {
  const slots: Slot[] = [];
  const earliest = now.getTime() + MIN_LEAD_MS;
  // Scan one extra day so a late-evening `now` still yields `days` full days.
  for (let d = 0; d <= days; d++) {
    for (let h = FIRST_HOUR; h <= LAST_START_HOUR; h += SLOT_HOURS) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h);
      if (start.getTime() < earliest) continue;
      const day = start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      slots.push({ iso: start.toISOString(), label: `${day}, ${pad(h)}:00 – ${pad(h + SLOT_HOURS)}:00` });
    }
  }
  return trimToDays(slots, days);
}

function trimToDays(slots: Slot[], days: number): Slot[] {
  const dates = [...new Set(slots.map((s) => new Date(s.iso).toDateString()))].slice(0, days);
  return slots.filter((s) => dates.includes(new Date(s.iso).toDateString()));
}
