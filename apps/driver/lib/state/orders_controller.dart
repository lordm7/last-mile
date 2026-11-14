import 'dart:async';

import 'package:flutter/foundation.dart';

import '../data/api_client.dart';
import '../data/live_client.dart';
import '../data/models.dart';

enum DriverAction { pickup, arrive, deliver, fail }

/// The driver's orders for this session: REST for loads/actions, Socket.IO for pushes.
///
/// `GET /driver/orders` only returns active orders, so finished ones ("done") are
/// remembered locally for the rest of the session once we've seen them finish.
class OrdersController extends ChangeNotifier {
  OrdersController(this._api, this._live);

  final DriverApi _api;
  final LiveEvents _live;

  final _orders = <String, Order>{}; // insertion-ordered
  final _busy = <String>{};
  final _prompts = StreamController<Order>.broadcast();
  final _subs = <StreamSubscription<Order>>[];

  bool _loading = false;
  ApiException? _error;

  List<Order> get active => [for (final o in _orders.values) if (o.status.isActiveForDriver) o];
  List<Order> get done => [for (final o in _orders.values) if (!o.status.isActiveForDriver) o];
  bool get loading => _loading;
  String? get error => _error?.message;

  /// The last error itself (status 0 = network), for user-facing wording.
  ApiException? get errorDetail => _error;
  bool isBusy(String id) => _busy.contains(id);
  Order? byId(String id) => _orders[id];

  /// "Call the customer now" prompts — the payload is the full order, so the UI can
  /// show it even if the order is no longer in [active].
  Stream<Order> get callPrompts => _prompts.stream;

  Future<void> start(String token) async {
    _cancelSubs();
    _subs
      ..add(_live.orderUpdates.listen(_merge))
      ..add(_live.callPrompts.listen((o) {
        _merge(o);
        _prompts.add(o);
      }));
    _live.connect(token);
    await refresh();
  }

  void stop() {
    _cancelSubs();
    _live.disconnect();
    _orders.clear();
    _busy.clear();
    _error = null;
    notifyListeners();
  }

  Future<void> refresh() async {
    _loading = true;
    notifyListeners();
    try {
      final fresh = await _api.myOrders();
      final kept = [for (final o in _orders.values) if (!o.status.isActiveForDriver) o];
      _orders
        ..clear()
        ..addEntries(fresh.map((o) => MapEntry(o.id, o)));
      for (final o in kept) {
        _orders.putIfAbsent(o.id, () => o);
      }
      _error = null;
    } on ApiException catch (e) {
      _error = e;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  /// Runs a driver action. Returns null on success, else the error message.
  /// On a rejected action (e.g. 409: state changed elsewhere) the list is re-synced.
  Future<String?> act(Order order, DriverAction action, {FailureReason? reason, String? note}) async {
    assert(action != DriverAction.fail || reason != null, 'fail needs a reason');
    if (_busy.contains(order.id)) return null;
    _busy.add(order.id);
    notifyListeners();
    try {
      final updated = await switch (action) {
        DriverAction.pickup => _api.pickup(order.id),
        DriverAction.arrive => _api.arrive(order.id),
        DriverAction.deliver => _api.deliver(order.id),
        DriverAction.fail => _api.fail(order.id, reason!, note),
      };
      _error = null;
      _busy.remove(order.id);
      _merge(updated);
      return null;
    } on ApiException catch (e) {
      _busy.remove(order.id);
      if (e.status != 401 && !e.isNetwork) await refresh();
      _error = e; // after refresh, which clears errors on success
      notifyListeners();
      return e.message;
    }
  }

  void clearError() {
    if (_error == null) return;
    _error = null;
    notifyListeners();
  }

  void _merge(Order o) {
    final existing = _orders[o.id];
    if (existing != null && o.updatedAt.isBefore(existing.updatedAt)) return; // stale push
    _orders[o.id] = o;
    notifyListeners();
  }

  void _cancelSubs() {
    for (final s in _subs) {
      s.cancel();
    }
    _subs.clear();
  }

  @override
  void dispose() {
    _cancelSubs();
    _prompts.close();
    super.dispose();
  }
}
