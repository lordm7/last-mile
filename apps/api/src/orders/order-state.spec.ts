import { FailureReason, OrderStatus } from '@prisma/client';
import { InvalidTransitionError, nextStatus, OrderAction } from './order-state';

const S = OrderStatus;
const fail = (reason: FailureReason): OrderAction => ({ type: 'FAIL', reason });

describe('nextStatus', () => {
  const valid: [OrderStatus, OrderAction, OrderStatus][] = [
    [S.CREATED, { type: 'ASSIGN' }, S.ASSIGNED],
    [S.RESCHEDULED, { type: 'ASSIGN' }, S.ASSIGNED],
    [S.ASSIGNED, { type: 'PICK_UP' }, S.PICKED_UP],
    [S.PICKED_UP, { type: 'ARRIVE' }, S.ARRIVED],
    [S.ARRIVED, { type: 'DELIVER' }, S.DELIVERED],
    [S.AWAITING_CUSTOMER, { type: 'DELIVER' }, S.DELIVERED],
    [S.ARRIVED, fail('NOT_ANSWERING'), S.AWAITING_CUSTOMER],
    [S.AWAITING_CUSTOMER, fail('NOT_ANSWERING'), S.RESCHEDULED],
    [S.ARRIVED, fail('DAMAGED'), S.RETURNED],
    [S.AWAITING_CUSTOMER, fail('DAMAGED'), S.RETURNED],
    [S.ARRIVED, fail('WRONG_ADDRESS'), S.ADDRESS_PENDING],
    [S.AWAITING_CUSTOMER, fail('WRONG_ADDRESS'), S.ADDRESS_PENDING],
    [S.ARRIVED, fail('REFUSED'), S.CANCELLED],
    [S.AWAITING_CUSTOMER, fail('REFUSED'), S.CANCELLED],
    [S.ADDRESS_PENDING, { type: 'ADDRESS_FIXED' }, S.PICKED_UP],
    [S.ADDRESS_PENDING, { type: 'ADDRESS_TIMEOUT' }, S.RESCHEDULED],
  ];

  it.each(valid)('%s + %j -> %s', (from, action, to) => {
    expect(nextStatus(from, action)).toBe(to);
  });

  const allActions: OrderAction[] = [
    { type: 'ASSIGN' },
    { type: 'PICK_UP' },
    { type: 'ARRIVE' },
    { type: 'DELIVER' },
    fail('NOT_ANSWERING'),
    fail('DAMAGED'),
    fail('WRONG_ADDRESS'),
    fail('REFUSED'),
    { type: 'ADDRESS_FIXED' },
    { type: 'ADDRESS_TIMEOUT' },
  ];
  const terminal = [S.DELIVERED, S.RETURNED, S.CANCELLED];
  const terminalCases = terminal.flatMap((s) => allActions.map((a) => [s, a] as const));

  it.each(terminalCases)('terminal %s rejects %j', (from, action) => {
    expect(() => nextStatus(from, action)).toThrow(InvalidTransitionError);
  });

  it('rejects a double-tapped ARRIVE', () => {
    expect(() => nextStatus(S.ARRIVED, { type: 'ARRIVE' })).toThrow(InvalidTransitionError);
  });

  it('exposes from/action on the error', () => {
    try {
      nextStatus(S.CREATED, { type: 'DELIVER' });
      throw new Error('expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(InvalidTransitionError);
      expect((e as InvalidTransitionError).from).toBe(S.CREATED);
      expect((e as InvalidTransitionError).action).toEqual({ type: 'DELIVER' });
    }
  });
});
