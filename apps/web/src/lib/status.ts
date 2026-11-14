export type Tone = 'ok' | 'warn' | 'bad' | 'info';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  CREATED: { label: 'Order received', tone: 'info' },
  ASSIGNED: { label: 'Driver assigned', tone: 'info' },
  PICKED_UP: { label: 'On the way', tone: 'info' },
  ARRIVED: { label: 'Driver has arrived', tone: 'info' },
  AWAITING_CUSTOMER: { label: 'Waiting for you', tone: 'warn' },
  DELIVERED: { label: 'Delivered', tone: 'ok' },
  RESCHEDULED: { label: 'Needs a new time', tone: 'warn' },
  ADDRESS_PENDING: { label: 'Needs your address', tone: 'warn' },
  RETURNED: { label: 'Returned to seller', tone: 'bad' },
  CANCELLED: { label: 'Cancelled', tone: 'bad' },
};

const REASONS: Record<string, string> = {
  NOT_ANSWERING: 'Customer not answering',
  DAMAGED: 'Item damaged',
  WRONG_ADDRESS: 'Address problem',
  REFUSED: 'Refused at the door',
};

export const ALL_STATUSES = Object.keys(STATUS);
export const ALL_REASONS = Object.keys(REASONS);

const OPS: Record<string, string> = {
  CREATED: 'New',
  ASSIGNED: 'Assigned',
  PICKED_UP: 'Out for delivery',
  ARRIVED: 'At the door',
  AWAITING_CUSTOMER: 'Customer not answering',
  DELIVERED: 'Delivered',
  RESCHEDULED: 'Rescheduled',
  ADDRESS_PENDING: 'Waiting for address fix',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
};

export type Audience = 'customer' | 'ops';

export function statusLabel(status: string, audience: Audience = 'customer'): string {
  if (audience === 'ops') return OPS[status] ?? status;
  return STATUS[status]?.label ?? status;
}

/** A failure reason is stale once the order is moving again (e.g. after the address was fixed). */
export function showsReason(status: string): boolean {
  return ['RESCHEDULED', 'ADDRESS_PENDING', 'RETURNED', 'CANCELLED'].includes(status);
}

export function statusTone(status: string): Tone {
  return STATUS[status]?.tone ?? 'info';
}

export function reasonLabel(reason: string | null | undefined): string {
  if (!reason) return '';
  return REASONS[reason] ?? reason;
}
