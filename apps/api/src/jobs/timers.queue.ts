import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { TimerName } from '../orders/failure-rules';

export const TIMERS_QUEUE = 'order-timers';
export const TIMER_NAMES: TimerName[] = ['CALL_PROMPT', 'ADDRESS_TIMEOUT'];

export interface TimerJobData {
  orderId: string;
}

/** BullMQ rejects ':' in custom job ids, so ids are `${orderId}-${name}`. */
export const timerJobId = (orderId: string, name: TimerName) => `${orderId}-${name}`;

@Injectable()
export class TimersQueue {
  constructor(@InjectQueue(TIMERS_QUEUE) private readonly queue: Queue<TimerJobData>) {}

  async schedule(orderId: string, name: TimerName, delayMs: number): Promise<void> {
    await this.queue.add(
      name,
      { orderId },
      { jobId: timerJobId(orderId, name), delay: delayMs, removeOnComplete: true, removeOnFail: 100 },
    );
  }

  async cancelAll(orderId: string): Promise<void> {
    for (const name of TIMER_NAMES) {
      const job = await this.queue.getJob(timerJobId(orderId, name));
      // An active (running) job can't be removed; the processor re-checks status anyway.
      if (job && !(await job.isActive())) await job.remove();
    }
  }
}
