import { Notifier, OutgoingMessage, render } from './notifier';

/** The slice of the Twilio client we use — injectable so tests can mock it. */
export interface TwilioLike {
  messages: { create(opts: { to: string; from: string; body: string }): Promise<unknown> };
}

export class TwilioNotifier extends Notifier {
  constructor(
    private readonly client: TwilioLike,
    private readonly from: { whatsappFrom: string; smsFrom: string },
  ) {
    super();
  }

  async send(msg: OutgoingMessage) {
    const body = render(msg.template, msg.params);
    try {
      await this.client.messages.create({ to: `whatsapp:${msg.to}`, from: this.from.whatsappFrom, body });
      return { channel: 'whatsapp' as const };
    } catch {
      // WhatsApp unavailable (not opted in, sandbox expired, outage) → SMS fallback.
      await this.client.messages.create({ to: msg.to, from: this.from.smsFrom, body });
      return { channel: 'sms' as const };
    }
  }
}
