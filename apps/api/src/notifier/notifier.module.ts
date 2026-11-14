import { Module } from '@nestjs/common';
import twilio from 'twilio';
import { APP_CONFIG, AppConfig } from '../config';
import { ConsoleNotifier } from './console.notifier';
import { Notifier } from './notifier';
import { TwilioNotifier } from './twilio.notifier';

@Module({
  providers: [
    {
      provide: Notifier,
      inject: [APP_CONFIG],
      useFactory: (cfg: AppConfig): Notifier =>
        cfg.notifier === 'twilio'
          ? new TwilioNotifier(twilio(cfg.twilio.sid, cfg.twilio.token), cfg.twilio)
          : new ConsoleNotifier(),
    },
  ],
  exports: [Notifier],
})
export class NotifierModule {}
