import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import 'models.dart';

/// Server-pushed events for the logged-in driver.
abstract class LiveEvents {
  /// `order.updated` — the full order after any change.
  Stream<Order> get orderUpdates;

  /// `driver.callPrompt` — "call the customer now" (fires 3 min after NOT_ANSWERING).
  Stream<Order> get callPrompts;

  void connect(String token);
  void disconnect();
  void dispose();
}

/// Socket.IO client for the API's `/live` namespace (JWT in `auth.token`).
class LiveClient implements LiveEvents {
  LiveClient(this.baseUrl);

  final String baseUrl;
  io.Socket? _socket;
  final _updates = StreamController<Order>.broadcast();
  final _prompts = StreamController<Order>.broadcast();

  @override
  Stream<Order> get orderUpdates => _updates.stream;
  @override
  Stream<Order> get callPrompts => _prompts.stream;

  @override
  void connect(String token) {
    disconnect();
    final socket = io.io(
      '$baseUrl/live',
      io.OptionBuilder()
          .setTransports(['websocket'])
          .setAuth({'token': token})
          .enableForceNew()
          .enableReconnection()
          .disableAutoConnect()
          .build(),
    );
    socket.on('order.updated', (data) => _emit(_updates, data));
    socket.on('driver.callPrompt', (data) => _emit(_prompts, data));
    socket.onConnectError((e) => debugPrint('live: connect error $e'));
    _socket = socket..connect();
  }

  void _emit(StreamController<Order> sink, Object? data) {
    if (data is! Map) return;
    try {
      sink.add(Order.fromJson(Map<String, dynamic>.from(data)));
    } catch (e) {
      debugPrint('live: bad payload $e');
    }
  }

  @override
  void disconnect() {
    _socket?.dispose();
    _socket = null;
  }

  @override
  void dispose() {
    disconnect();
    _updates.close();
    _prompts.close();
  }
}
