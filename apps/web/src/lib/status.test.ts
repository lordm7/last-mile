import { reasonLabel, showsReason, statusLabel, statusTone } from './status';

const ALL = ['CREATED','ASSIGNED','PICKED_UP','ARRIVED','AWAITING_CUSTOMER','DELIVERED','RESCHEDULED','ADDRESS_PENDING','RETURNED','CANCELLED'];

describe('status labels', () => {
  it('describes AWAITING_CUSTOMER from the customer point of view', () => {
    expect(statusLabel('AWAITING_CUSTOMER')).toBe('Waiting for you');
  });
  it('has a non-empty label and a tone for every status', () => {
    for (const s of ALL) {
      expect(statusLabel(s)).not.toBe('');
      expect(statusLabel(s)).not.toBe(s);
      expect(['ok', 'warn', 'bad', 'info']).toContain(statusTone(s));
    }
  });
  it('marks delivered ok and cancelled bad', () => {
    expect(statusTone('DELIVERED')).toBe('ok');
    expect(statusTone('CANCELLED')).toBe('bad');
  });
  it('labels failure reasons and tolerates null', () => {
    expect(reasonLabel('WRONG_ADDRESS')).toBe('Address problem');
    expect(reasonLabel(null)).toBe('');
  });
});

describe('operations wording', () => {
  it('speaks to dispatchers, not customers', () => {
    expect(statusLabel('AWAITING_CUSTOMER', 'ops')).toBe('Customer not answering');
    expect(statusLabel('ADDRESS_PENDING', 'ops')).toBe('Waiting for address fix');
  });
  it('has an ops label for every status', () => {
    for (const s of ALL) expect(statusLabel(s, 'ops')).not.toBe(s);
  });
  it('only explains a failure reason while it still matters', () => {
    expect(showsReason('AWAITING_CUSTOMER')).toBe(false); // the ops status already says it
    expect(showsReason('PICKED_UP')).toBe(false);
    expect(showsReason('CANCELLED')).toBe(true);
  });
});
