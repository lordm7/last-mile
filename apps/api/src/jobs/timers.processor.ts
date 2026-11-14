import { Processor, WorkerHost } from '@nestjs/bullmq';
import { OrderStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { TimerName } from '../orders/failure-rules';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { OrderEventsPublisher } from '../realtime/publisher';
import { TIMERS_QUEUE, TimerJobData } from './timers.queue';

@Processor(TIMERS_QUEUE)
export class TimersProcessor extends WorkerHost {
  constructor(
    private readonly orders: OrdersService,
    private readonly prisma: PrismaService,
    private readonly publisher: OrderEventsPublisher,
  ) {
    super();
  }

  async process(job: Job<TimerJobData>): Promise<void> {
    await this.handle(job.name as TimerName, job.data.orderId);
  }

  /** Re-checks the order's current status: a timer is stale if the situation changed since it was set. */
  async handle(name: TimerName, orderId: string): Promise<void> {
    const order = await this.orders.getOrThrow(orderId);
    if (name === 'CALL_PROMPT' && order.status === OrderStatus.AWAITING_CUSTOMER && order.driverId) {
      await this.prisma.orderEvent.create({ data: { orderId, type: 'CALL_PROMPT' } });
      this.publisher.callPrompt(order.driverId, order);
    } else if (name === 'ADDRESS_TIMEOUT' && order.status === OrderStatus.ADDRESS_PENDING) {
      await this.orders.apply(orderId, { type: 'ADDRESS_TIMEOUT' }, null);
    }
  }
}
