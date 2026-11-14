import { OrderStatus } from '@prisma/client';
import { TimersProcessor } from './timers.processor';

describe('TimersProcessor', () => {
  const orders = { getOrThrow: jest.fn(), apply: jest.fn() };
  const prisma = { orderEvent: { create: jest.fn() } };
  const publisher = { orderUpdated: jest.fn(), callPrompt: jest.fn() };
  let processor: TimersProcessor;

  const order = (status: OrderStatus) => ({ id: 'o1', status, driverId: 'd1' });

  beforeEach(() => {
    jest.clearAllMocks();
    processor = new TimersProcessor(orders as never, prisma as never, publisher as never);
  });

  it('CALL_PROMPT on an order that is now DELIVERED does nothing', async () => {
    orders.getOrThrow.mockResolvedValue(order(OrderStatus.DELIVERED));
    await processor.handle('CALL_PROMPT', 'o1');
    expect(publisher.callPrompt).not.toHaveBeenCalled();
    expect(prisma.orderEvent.create).not.toHaveBeenCalled();
  });

  it('CALL_PROMPT on AWAITING_CUSTOMER records an event and prompts the driver', async () => {
    const o = order(OrderStatus.AWAITING_CUSTOMER);
    orders.getOrThrow.mockResolvedValue(o);
    await processor.handle('CALL_PROMPT', 'o1');
    expect(prisma.orderEvent.create).toHaveBeenCalledWith({ data: { orderId: 'o1', type: 'CALL_PROMPT' } });
    expect(publisher.callPrompt).toHaveBeenCalledWith('d1', o);
  });

  it('ADDRESS_TIMEOUT on an order that is now PICKED_UP does nothing', async () => {
    orders.getOrThrow.mockResolvedValue(order(OrderStatus.PICKED_UP));
    await processor.handle('ADDRESS_TIMEOUT', 'o1');
    expect(orders.apply).not.toHaveBeenCalled();
  });

  it('ADDRESS_TIMEOUT on ADDRESS_PENDING applies ADDRESS_TIMEOUT as the system', async () => {
    orders.getOrThrow.mockResolvedValue(order(OrderStatus.ADDRESS_PENDING));
    await processor.handle('ADDRESS_TIMEOUT', 'o1');
    expect(orders.apply).toHaveBeenCalledWith('o1', { type: 'ADDRESS_TIMEOUT' }, null);
  });
});
