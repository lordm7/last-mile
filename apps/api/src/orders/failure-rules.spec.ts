import { OrderStatus } from '@prisma/client';
import { Effects, effectsFor } from './failure-rules';
import { InvalidTransitionError } from './order-state';

const S = OrderStatus;
const cfg = { callPromptDelayMs: 180000, addressFixWindowMs: 900000 };
const base = { notify: [], schedule: [], cancelTimers: true, createReplacement: false };

describe('effectsFor', () => {
  const cases: [string, OrderStatus, Parameters<typeof effectsFor>[1], Effects][] = [
    ['pick up', S.ASSIGNED, { type: 'PICK_UP' }, { ...base, status: S.PICKED_UP, notify: ['ON_THE_WAY'] }],
    ['deliver', S.ARRIVED, { type: 'DELIVER' }, { ...base, status: S.DELIVERED, notify: ['DELIVERED'] }],
    [
      'first not answering',
      S.ARRIVED,
      { type: 'FAIL', reason: 'NOT_ANSWERING' },
      {
        ...base,
        status: S.AWAITING_CUSTOMER,
        notify: ['REMINDER_NOT_ANSWERING'],
        schedule: [{ name: 'CALL_PROMPT', delayMs: 180000 }],
      },
    ],
    [
      'second not answering',
      S.AWAITING_CUSTOMER,
      { type: 'FAIL', reason: 'NOT_ANSWERING' },
      { ...base, status: S.RESCHEDULED, notify: ['RESCHEDULE_LINK'] },
    ],
    [
      'damaged',
      S.ARRIVED,
      { type: 'FAIL', reason: 'DAMAGED' },
      { ...base, status: S.RETURNED, notify: ['DAMAGED_REPLACEMENT'], createReplacement: true },
    ],
    [
      'wrong address',
      S.ARRIVED,
      { type: 'FAIL', reason: 'WRONG_ADDRESS' },
      {
        ...base,
        status: S.ADDRESS_PENDING,
        notify: ['FIX_ADDRESS_LINK'],
        schedule: [{ name: 'ADDRESS_TIMEOUT', delayMs: 900000 }],
      },
    ],
    [
      'refused',
      S.ARRIVED,
      { type: 'FAIL', reason: 'REFUSED' },
      { ...base, status: S.CANCELLED, notify: ['REFUSED_CANCELLED'] },
    ],
    [
      'address timeout',
      S.ADDRESS_PENDING,
      { type: 'ADDRESS_TIMEOUT' },
      { ...base, status: S.RESCHEDULED, notify: ['RESCHEDULE_LINK'] },
    ],
    ['assign', S.CREATED, { type: 'ASSIGN' }, { ...base, status: S.ASSIGNED }],
    ['arrive', S.PICKED_UP, { type: 'ARRIVE' }, { ...base, status: S.ARRIVED }],
    ['address fixed', S.ADDRESS_PENDING, { type: 'ADDRESS_FIXED' }, { ...base, status: S.PICKED_UP }],
  ];

  it.each(cases)('%s', (_name, from, action, expected) => {
    expect(effectsFor(from, action, cfg)).toEqual(expected);
  });

  it('propagates invalid transitions', () => {
    expect(() => effectsFor(S.DELIVERED, { type: 'FAIL', reason: 'DAMAGED' }, cfg)).toThrow(
      InvalidTransitionError,
    );
  });
});
