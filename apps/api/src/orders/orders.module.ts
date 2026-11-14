import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module';
import { TimersProcessor } from '../jobs/timers.processor';
import { NotifierModule } from '../notifier/notifier.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ReportsController } from '../reports/reports.controller';
import { TrackingController } from '../tracking/tracking.controller';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [JobsModule, NotifierModule, RealtimeModule],
  controllers: [OrdersController, TrackingController, ReportsController],
  providers: [OrdersService, TimersProcessor],
  exports: [OrdersService],
})
export class OrdersModule {}
