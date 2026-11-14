import { ConsoleNotifier } from './console.notifier';
import { render } from './notifier';
import { TwilioNotifier } from './twilio.notifier';

const params = { customerName: 'Sara', orderCode: 'ORD-1001', link: 'http://web.test/t/abc' };

describe('render', () => {
  it('RESCHEDULE_LINK contains the link and order code', () => {
    const text = render('RESCHEDULE_LINK', params);
    expect(text).toContain('http://web.test/t/abc');
    expect(text).toContain('ORD-1001');
  });

  it.each([
    'ON_THE_WAY',
    'DELIVERED',
    'REMINDER_NOT_ANSWERING',
    'RESCHEDULE_LINK',
    'FIX_ADDRESS_LINK',
    'DAMAGED_REPLACEMENT',
    'REFUSED_CANCELLED',
  ] as const)('%s renders non-empty text with the order code', (t) => {
    expect(render(t, params)).toContain('ORD-1001');
  });
});

describe('ConsoleNotifier', () => {
  it('logs the rendered text and reports console channel', async () => {
    const log = jest.fn();
    const n = new ConsoleNotifier(log);
    const res = await n.send({ to: '+966511111111', template: 'ON_THE_WAY', params });
    expect(res).toEqual({ channel: 'console' });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('ORD-1001'));
  });
});

describe('TwilioNotifier', () => {
  const from = { whatsappFrom: 'whatsapp:+14155238886', smsFrom: '+15005550006' };
  const msg = { to: '+966511111111', template: 'ON_THE_WAY' as const, params };

  it('sends via WhatsApp first', async () => {
    const create = jest.fn().mockResolvedValue({ sid: 'SM1' });
    const n = new TwilioNotifier({ messages: { create } }, from);
    await expect(n.send(msg)).resolves.toEqual({ channel: 'whatsapp' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'whatsapp:+966511111111', from: 'whatsapp:+14155238886' }),
    );
  });

  it('falls back to SMS when WhatsApp throws', async () => {
    const create = jest
      .fn()
      .mockRejectedValueOnce(new Error('whatsapp down'))
      .mockResolvedValueOnce({ sid: 'SM2' });
    const n = new TwilioNotifier({ messages: { create } }, from);
    await expect(n.send(msg)).resolves.toEqual({ channel: 'sms' });
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: '+966511111111', from: '+15005550006' }),
    );
  });

  it('rejects when both channels fail', async () => {
    const create = jest.fn().mockRejectedValue(new Error('down'));
    const n = new TwilioNotifier({ messages: { create } }, from);
    await expect(n.send(msg)).rejects.toThrow();
    expect(create).toHaveBeenCalledTimes(2);
  });
});
