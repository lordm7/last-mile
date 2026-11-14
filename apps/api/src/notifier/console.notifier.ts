import { Notifier, OutgoingMessage, render } from './notifier';

/** Dev/demo notifier: prints the message instead of sending it. Free to run. */
export class ConsoleNotifier extends Notifier {
  constructor(private readonly log: (line: string) => void = (l) => console.log(l)) {
    super();
  }

  async send(msg: OutgoingMessage) {
    this.log(`[notify → ${msg.to}] (${msg.template}) ${render(msg.template, msg.params)}`);
    return { channel: 'console' as const };
  }
}
