import 'dart:convert';

import 'package:http/http.dart' as http;

import 'models.dart';

/// Error from the API (`{statusCode, message}`), or status 0 when the server can't be reached.
class ApiException implements Exception {
  const ApiException(this.status, this.message);
  final int status;
  final String message;

  bool get isNetwork => status == 0;

  @override
  String toString() => 'ApiException($status): $message';
}

/// The account logged in fine but isn't a driver (e.g. the admin seed user).
class NotDriverException extends ApiException {
  const NotDriverException() : super(403, 'This app is for drivers only');
}

/// The order operations the driver UI needs; [ApiClient] is the real one.
abstract class DriverApi {
  Future<List<Order>> myOrders();
  Future<Order> pickup(String id);
  Future<Order> arrive(String id);
  Future<Order> deliver(String id);
  Future<Order> fail(String id, FailureReason reason, String? note);
}

class ApiClient implements DriverApi {
  ApiClient(String baseUrl, {http.Client? client})
      : baseUrl = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl,
        _http = client ?? http.Client();

  final String baseUrl;
  final http.Client _http;

  /// Bearer token for authenticated calls.
  String? token;

  /// Called when an authenticated call returns 401 (token expired / revoked).
  void Function()? onUnauthorized;

  Future<LoginResult> login(String phone, String password) async {
    final body = await _send('POST', '/auth/login', {'phone': phone, 'password': password}, false) as Map<String, dynamic>;
    final user = User.fromJson(body['user'] as Map<String, dynamic>);
    if (user.role != Role.DRIVER) throw const NotDriverException();
    return LoginResult(body['accessToken'] as String, user);
  }

  @override
  Future<List<Order>> myOrders() async {
    final list = await _send('GET', '/driver/orders') as List<dynamic>;
    return [for (final j in list) Order.fromJson(j as Map<String, dynamic>)];
  }

  @override
  Future<Order> pickup(String id) => _orderAction(id, 'pickup');
  @override
  Future<Order> arrive(String id) => _orderAction(id, 'arrive');
  @override
  Future<Order> deliver(String id) => _orderAction(id, 'deliver');
  @override
  Future<Order> fail(String id, FailureReason reason, String? note) => _orderAction(id, 'fail', {
        'reason': reason.name,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      });

  Future<Order> _orderAction(String id, String action, [Map<String, dynamic>? body]) async {
    final j = await _send('POST', '/orders/${Uri.encodeComponent(id)}/$action', body ?? const {});
    return Order.fromJson(j as Map<String, dynamic>);
  }

  Future<Object?> _send(String method, String path, [Object? body, bool authed = true]) async {
    final req = http.Request(method, Uri.parse('$baseUrl$path'));
    req.headers['Accept'] = 'application/json';
    if (body != null) {
      req.headers['Content-Type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    if (authed && token != null) req.headers['Authorization'] = 'Bearer $token';

    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(req));
    } on http.ClientException catch (e) {
      throw ApiException(0, e.message);
    } on Exception catch (e) {
      // SocketException, TimeoutException… — anything below HTTP.
      throw ApiException(0, e.toString());
    }

    final decoded = _decode(res.body);
    if (res.statusCode >= 200 && res.statusCode < 300) return decoded;

    if (res.statusCode == 401 && authed) onUnauthorized?.call();
    throw ApiException(res.statusCode, _message(decoded) ?? 'HTTP ${res.statusCode}');
  }

  static Object? _decode(String body) {
    if (body.isEmpty) return null;
    try {
      return jsonDecode(body);
    } on FormatException {
      return null;
    }
  }

  static String? _message(Object? decoded) {
    if (decoded is! Map) return null;
    final m = decoded['message'];
    if (m is String) return m;
    if (m is List) return m.map((e) => '$e').join('\n');
    return null;
  }
}
