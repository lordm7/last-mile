import { OrderStatus } from '@prisma/client';
import { nextStatus, OrderAction } from './order-state';

export type Template =
  | 'ON_THE_WAY'
  | 'DELIVERED'
  | 'REMINDER_NOT_ANSWERING'
  | 'RESCHEDULE_LINK'
  | 'FIX_ADDRESS_LINK'
  | 'DAMAGED_REPLACEMENT'
  | 'REFUSED_CANCELLED';

export type TimerName = 'CALL_PROMPT' | 'ADDRESS_TIMEOUT';

export interface Effects {
  status: OrderStatus;
  notify: Template[];
  schedule: { name: TimerName; delayMs: number }[];
  cancelTimers: boolean;
  createReplacement: boolean;
}

export interface RuleConfig {
  callPromptDelayMs: number;
  addressFixWindowMs: number;
}

/**
 * Pure decision: what happens to an order when `action` is applied in `current` status.
 * Every transition clears the order's pending timers before new ones are scheduled.
 */
export function effectsFor(current: OrderStatus, action: OrderAction, cfg: RuleConfig): Effects {
  const status = nextStatus(current, action);
  const effects: Effects = { status, notify: [], schedule: [], cancelTimers: true, createReplacement: false };

  switch (action.type) {
    case 'PICK_UP':
      effects.notify.push('ON_THE_WAY');
      break;
    case 'DELIVER':
      effects.notify.push('DELIVERED');
      break;
    case 'ADDRESS_TIMEOUT':
      effects.notify.push('RESCHEDULE_LINK');
      break;
    case 'FAIL':
      switch (action.reason) {
        case 'NOT_ANSWERING':
          if (status === OrderStatus.AWAITING_CUSTOMER) {
            effects.notify.push('REMINDER_NOT_ANSWERING');
            effects.schedule.push({ name: 'CALL_PROMPT', delayMs: cfg.callPromptDelayMs });
          } else {
            effects.notify.push('RESCHEDULE_LINK');
          }
          break;
        case 'DAMAGED':
          effects.notify.push('DAMAGED_REPLACEMENT');
          effects.createReplacement = true;
          break;
        case 'WRONG_ADDRESS':
          effects.notify.push('FIX_ADDRESS_LINK');
          effects.schedule.push({ name: 'ADDRESS_TIMEOUT', delayMs: cfg.addressFixWindowMs });
          break;
        case 'REFUSED':
          effects.notify.push('REFUSED_CANCELLED');
          break;
      }
      break;
  }
  return effects;
}
