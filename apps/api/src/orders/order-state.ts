import { FailureReason, OrderStatus } from '@prisma/client';

export type OrderAction =
  | { type: 'ASSIGN' }
  | { type: 'PICK_UP' }
  | { type: 'ARRIVE' }
  | { type: 'DELIVER' }
  | { type: 'FAIL'; reason: FailureReason }
  | { type: 'ADDRESS_FIXED' }
  | { type: 'ADDRESS_TIMEOUT' };

export class InvalidTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly action: OrderAction,
  ) {
    super(`Cannot apply ${actionKey(action)} to an order in status ${from}`);
    this.name = 'InvalidTransitionError';
  }
}

export function actionKey(action: OrderAction): string {
  return action.type === 'FAIL' ? `FAIL_${action.reason}` : action.type;
}

const S = OrderStatus;

/** from -> actionKey -> to. Anything missing is an invalid transition. */
const TABLE: Partial<Record<OrderStatus, Record<string, OrderStatus>>> = {
  [S.CREATED]: { ASSIGN: S.ASSIGNED },
  [S.RESCHEDULED]: { ASSIGN: S.ASSIGNED },
  [S.ASSIGNED]: { PICK_UP: S.PICKED_UP },
  [S.PICKED_UP]: { ARRIVE: S.ARRIVED },
  [S.ARRIVED]: {
    DELIVER: S.DELIVERED,
    FAIL_NOT_ANSWERING: S.AWAITING_CUSTOMER,
    FAIL_DAMAGED: S.RETURNED,
    FAIL_WRONG_ADDRESS: S.ADDRESS_PENDING,
    FAIL_REFUSED: S.CANCELLED,
  },
  [S.AWAITING_CUSTOMER]: {
    DELIVER: S.DELIVERED,
    FAIL_NOT_ANSWERING: S.RESCHEDULED,
    FAIL_DAMAGED: S.RETURNED,
    FAIL_WRONG_ADDRESS: S.ADDRESS_PENDING,
    FAIL_REFUSED: S.CANCELLED,
  },
  [S.ADDRESS_PENDING]: { ADDRESS_FIXED: S.PICKED_UP, ADDRESS_TIMEOUT: S.RESCHEDULED },
};

export const TERMINAL_STATUSES: OrderStatus[] = [S.DELIVERED, S.RETURNED, S.CANCELLED];

export function nextStatus(current: OrderStatus, action: OrderAction): OrderStatus {
  const to = TABLE[current]?.[actionKey(action)];
  if (!to) throw new InvalidTransitionError(current, action);
  return to;
}
