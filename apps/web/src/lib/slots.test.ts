import { nextSlots } from './slots';

describe('nextSlots', () => {
  it('starts the next morning when it is late in the evening', () => {
    const slots = nextSlots(new Date(2026, 10, 14, 20, 30));
    const first = new Date(slots[0].iso);
    expect(first.getDate()).toBe(15);
    expect(first.getHours()).toBe(9);
  });
  it('never offers a slot less than one hour from now', () => {
    const now = new Date(2026, 10, 14, 10, 15);
    for (const s of nextSlots(now)) {
      expect(new Date(s.iso).getTime()).toBeGreaterThanOrEqual(now.getTime() + 3600_000);
    }
    expect(new Date(nextSlots(now)[0].iso).getHours()).toBe(13);
  });
  it('offers 2-hour slots between 09:00 and 21:00 over the requested days', () => {
    const slots = nextSlots(new Date(2026, 10, 14, 6, 0), 2);
    expect(slots).toHaveLength(12);
    expect(slots.every((s) => { const h = new Date(s.iso).getHours(); return h >= 9 && h <= 19; })).toBe(true);
    expect(slots[0].label).toMatch(/09:00.?–.?11:00/);
  });
});
