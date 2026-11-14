import { Order } from '@prisma/client';

/** Pushes order changes to connected clients. Implemented by EventsGateway (Socket.IO). */
export abstract class OrderEventsPublisher {
  abstract orderUpdated(order: Order): void;
  abstract callPrompt(driverId: string, order: Order): void;
}

export class NoopPublisher extends OrderEventsPublisher {
  orderUpdated() {}
  callPrompt() {}
}
