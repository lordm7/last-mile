import { mergeOrder, type AdminOrder } from './live';

const o = (id: string, status: string, updatedAt = '2026-11-14T10:00:00Z'): AdminOrder =>
  ({ id, code: `ORD-${id}`, status, updatedAt } as AdminOrder);

describe('mergeOrder', () => {
  it('replaces an existing order in place, keeping its driver details', () => {
    const list = [{ ...o('1', 'ASSIGNED'), driver: { id: 'd', name: 'Driver A' } }, o('2', 'CREATED')];
    const next = mergeOrder(list, o('1', 'PICKED_UP', '2026-11-14T11:00:00Z'));
    expect(next.map((x) => x.status)).toEqual(['PICKED_UP', 'CREATED']);
    expect(next[0].driver?.name).toBe('Driver A');
  });
  it('puts a new order first', () => {
    expect(mergeOrder([o('1', 'CREATED')], o('9', 'CREATED')).map((x) => x.id)).toEqual(['9', '1']);
  });
  it('ignores an update older than what we already have', () => {
    const list = [o('1', 'DELIVERED', '2026-11-14T12:00:00Z')];
    expect(mergeOrder(list, o('1', 'ARRIVED', '2026-11-14T11:00:00Z'))[0].status).toBe('DELIVERED');
  });
});
