import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Order, Role } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { OrderEventsPublisher } from './publisher';

/**
 * Socket.IO namespace /live. Clients pass their JWT as `auth.token`.
 * Admins join room "admin"; drivers join "driver:<id>". Emits "ready" once rooms are joined.
 */
@WebSocketGateway({ namespace: '/live', cors: { origin: '*' } })
export class EventsGateway extends OrderEventsPublisher implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(private readonly auth: AuthService) {
    super();
  }

  async handleConnection(client: Socket) {
    const payload = this.auth.verify(client.handshake.auth?.token);
    if (!payload) {
      client.disconnect(true);
      return;
    }
    await client.join(payload.role === Role.ADMIN ? 'admin' : `driver:${payload.sub}`);
    client.emit('ready', { role: payload.role });
  }

  orderUpdated(order: Order) {
    this.server?.to('admin').emit('order.updated', order);
    if (order.driverId) this.server?.to(`driver:${order.driverId}`).emit('order.updated', order);
  }

  callPrompt(driverId: string, order: Order) {
    this.server?.to(`driver:${driverId}`).emit('driver.callPrompt', order);
  }
}
