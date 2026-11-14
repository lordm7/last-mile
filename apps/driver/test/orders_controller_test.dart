import 'package:driver/data/api_client.dart';
import 'package:driver/data/models.dart';
import 'package:driver/state/orders_controller.dart';
import 'package:flutter_test/flutter_test.dart';

import 'helpers.dart';

void main() {
  late FakeApi api;
  late FakeLive live;
  late OrdersController c;

  setUp(() {
    api = FakeApi([
      order(id: 'a', status: OrderStatus.ASSIGNED),
      order(id: 'b', status: OrderStatus.ARRIVED),
    ]);
    live = FakeLive();
    c = OrdersController(api, live);
  });

  tearDown(() => c.dispose());

  test('start() connects the live client and loads orders', () async {
    await c.start('jwt-1');
    expect(live.connectedWith, 'jwt-1');
    expect(c.active.map((o) => o.id), ['a', 'b']);
    expect(c.loading, isFalse);
  });

  test('order.updated merges by id; terminal moves from active to done', () async {
    await c.start('jwt-1');

    live.pushUpdate(api.orders[0].copyWith(status: OrderStatus.PICKED_UP));
    await pumpEventQueue();
    expect(c.byId('a')!.status, OrderStatus.PICKED_UP);
    expect(c.active.map((o) => o.id), ['a', 'b']);

    live.pushUpdate(api.orders[1].copyWith(status: OrderStatus.CANCELLED));
    await pumpEventQueue();
    expect(c.active.map((o) => o.id), ['a']);
    expect(c.done.map((o) => o.id), ['b']);
  });

  test('order.updated for a new order adds it', () async {
    await c.start('jwt-1');
    live.pushUpdate(order(id: 'new', status: OrderStatus.ASSIGNED));
    await pumpEventQueue();
    expect(c.active.map((o) => o.id), contains('new'));
  });

  test('done orders survive refresh (API lists only active ones)', () async {
    await c.start('jwt-1');
    await c.act(c.byId('b')!, DriverAction.deliver);
    expect(c.done.map((o) => o.id), ['b']);

    api.orders = [api.orders[0]]; // server no longer lists the delivered one
    await c.refresh();
    expect(c.active.map((o) => o.id), ['a']);
    expect(c.done.map((o) => o.id), ['b']);
  });

  test('act() calls the right endpoint and merges the result', () async {
    await c.start('jwt-1');
    final err = await c.act(c.byId('a')!, DriverAction.pickup);
    expect(err, isNull);
    expect(api.calls, ['pickup:a']);
    expect(c.byId('a')!.status, OrderStatus.PICKED_UP);

    await c.act(c.byId('b')!, DriverAction.fail, reason: FailureReason.NOT_ANSWERING, note: 'rang');
    expect(api.calls.last, 'fail-NOT_ANSWERING-rang:b');
  });

  test('409 (state changed elsewhere) sets error with the API message and refreshes', () async {
    await c.start('jwt-1');
    final before = api.listCalls;
    api.nextError = const ApiException(409, 'Cannot apply DELIVER to an order in status CANCELLED');

    final err = await c.act(c.byId('b')!, DriverAction.deliver);

    expect(err, contains('CANCELLED'));
    expect(c.error, contains('CANCELLED'));
    expect(api.listCalls, before + 1);
    expect(c.isBusy('b'), isFalse);
  });

  test('call prompt is emitted, even for an order no longer in the list', () async {
    await c.start('jwt-1');
    final prompts = <Order>[];
    final sub = c.callPrompts.listen(prompts.add);

    live.pushPrompt(order(id: 'gone', code: 'ORD-GONE', status: OrderStatus.AWAITING_CUSTOMER));
    await pumpEventQueue();

    expect(prompts.single.code, 'ORD-GONE');
    await sub.cancel();
  });

  test('refresh error is exposed and loading resets', () async {
    final failing = _ThrowingApi();
    final c2 = OrdersController(failing, live);
    await c2.refresh();
    expect(c2.error, 'boom');
    expect(c2.loading, isFalse);
    c2.dispose();
  });

  test('stop() disconnects and clears orders', () async {
    await c.start('jwt-1');
    c.stop();
    expect(live.connectedWith, isNull);
    expect(c.active, isEmpty);
  });
}

class _ThrowingApi extends FakeApi {
  @override
  Future<List<Order>> myOrders() async => throw const ApiException(500, 'boom');
}
