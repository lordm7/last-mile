import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config';
import { TIMERS_QUEUE, TimersQueue } from './timers.queue';

export function redisConnection(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    password: u.password || undefined,
    maxRetriesPerRequest: null,
  };
}

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (cfg: AppConfig) => ({ connection: redisConnection(cfg.redisUrl) }),
    }),
    BullModule.registerQueue({ name: TIMERS_QUEUE }),
  ],
  providers: [TimersQueue],
  exports: [TimersQueue, BullModule],
})
export class JobsModule {}
