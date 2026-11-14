import type { Template } from '../orders/failure-rules';

export interface MessageParams {
  customerName: string;
  orderCode: string;
  link: string;
  driverName?: string;
}

export interface OutgoingMessage {
  to: string;
  template: Template;
  params: MessageParams;
}

export type Channel = 'whatsapp' | 'sms' | 'console';

export abstract class Notifier {
  abstract send(msg: OutgoingMessage): Promise<{ channel: Channel }>;
}

const TEMPLATES: Record<Template, (p: MessageParams) => string> = {
  ON_THE_WAY: (p) =>
    `Hi ${p.customerName}, your order ${p.orderCode} is on the way${p.driverName ? ` with ${p.driverName}` : ''}. Track it: ${p.link}`,
  DELIVERED: (p) => `Hi ${p.customerName}, your order ${p.orderCode} has been delivered. Thank you!`,
  REMINDER_NOT_ANSWERING: (p) =>
    `Hi ${p.customerName}, our driver is at your door with order ${p.orderCode} but couldn't reach you. Please answer your phone or come to the door. Details: ${p.link}`,
  RESCHEDULE_LINK: (p) =>
    `Hi ${p.customerName}, we couldn't deliver order ${p.orderCode} today. Pick a new delivery time here: ${p.link}`,
  FIX_ADDRESS_LINK: (p) =>
    `Hi ${p.customerName}, our driver couldn't find the address for order ${p.orderCode}. Please correct it here within 15 minutes: ${p.link}`,
  DAMAGED_REPLACEMENT: (p) =>
    `Hi ${p.customerName}, order ${p.orderCode} was damaged in transit. We're returning it and sending a replacement. Track it: ${p.link}`,
  REFUSED_CANCELLED: (p) =>
    `Hi ${p.customerName}, order ${p.orderCode} was refused at delivery and has been cancelled. Details: ${p.link}`,
};

export function render(template: Template, params: MessageParams): string {
  return TEMPLATES[template](params);
}
