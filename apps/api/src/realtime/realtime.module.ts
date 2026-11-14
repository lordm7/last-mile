import { Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway';
import { OrderEventsPublisher } from './publisher';

@Module({
  providers: [EventsGateway, { provide: OrderEventsPublisher, useExisting: EventsGateway }],
  exports: [OrderEventsPublisher],
})
export class RealtimeModule {}
