import 'dart:async';

import 'package:driver/data/api_client.dart';
import 'package:driver/data/live_client.dart';
import 'package:driver/data/models.dart';

int _seq = 0;

Map<String, dynamic> orderJson({
  String? id,
  String? code,
  String status = 'ASSIGNED',
  String? failureReason,
  double? lat,
  double? lng,
  String address = '12 King Fahd Rd, Riyadh',
}) {
  final n = ++_seq;
  return {
    'id': id ?? 'o$n',
    'code': code ?? 'ORD-000$n',
    'customerName': 'Customer $n',
    'customerPhone': '+96651111111$n',
    'address': address,
    'lat': lat,
    'lng': lng,
    'status': status,
    'failureReason': failureReason,
    'driverId': 'u1',
    'trackingToken': 'tok$n',
    'scheduledFor': null,
    'parentOrderId': null,
    'addressDeadline': null,
    'createdAt': '2026-11-14T08:00:00.000Z',
    'updatedAt': DateTime.utc(2026, 11, 14, 8).add(Duration(seconds: n)).toIso8601String(),
  };
}

Order order({String? id, String? code, OrderStatus status = OrderStatus.ASSIGNED, double? lat, double? lng}) =>
    Order.fromJson(orderJson(id: id, code: code, status: status.name, lat: lat, lng: lng));

/// In-memory [DriverApi]: records calls, serves [orders], can be told to fail.
class FakeApi implements DriverApi {
  List<Order> orders;
  ApiException? nextError;
  int listCalls = 0;
  final calls = <String>[];

  FakeApi([List<Order>? orders]) : orders = orders ?? [];

  @override
  Future<List<Order>> myOrders() async {
    listCalls++;
    return List.of(orders);
  }

  Future<Order> _act(String id, String name, OrderStatus to) async {
    calls.add('$name:$id');
    final err = nextError;
    if (err != null) {
      nextError = null;
      throw err;
    }
    final current = orders.firstWhere((o) => o.id == id);
    final next = current.copyWith(status: to);
    orders = [for (final o in orders) if (o.id == id) next else o];
    return next;
  }

  @override
  Future<Order> pickup(String id) => _act(id, 'pickup', OrderStatus.PICKED_UP);
  @override
  Future<Order> arrive(String id) => _act(id, 'arrive', OrderStatus.ARRIVED);
  @override
  Future<Order> deliver(String id) => _act(id, 'deliver', OrderStatus.DELIVERED);
  @override
  Future<Order> fail(String id, FailureReason reason, String? note) =>
      _act(id, 'fail-${reason.name}${note == null ? '' : '-$note'}', OrderStatus.AWAITING_CUSTOMER);
}

class FakeLive implements LiveEvents {
  final _updates = StreamController<Order>.broadcast();
  final _prompts = StreamController<Order>.broadcast();
  String? connectedWith;
  bool disposed = false;

  void pushUpdate(Order o) => _updates.add(o);
  void pushPrompt(Order o) => _prompts.add(o);

  @override
  Stream<Order> get orderUpdates => _updates.stream;
  @override
  Stream<Order> get callPrompts => _prompts.stream;
  @override
  void connect(String token) => connectedWith = token;
  @override
  void disconnect() => connectedWith = null;
  @override
  void dispose() => disposed = true;
}
