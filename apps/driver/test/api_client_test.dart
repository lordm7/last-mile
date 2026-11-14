import 'dart:convert';

import 'package:driver/data/api_client.dart';
import 'package:driver/data/models.dart';
import 'package:driver/state/session.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers.dart';

http.Response json(Object body, int status) => http.Response(
      jsonEncode(body),
      status,
      headers: {'content-type': 'application/json'},
    );

void main() {
  group('Order.fromJson', () {
    test('parses enums by name, nullable coords and dates', () {
      final o = Order.fromJson(orderJson(status: 'AWAITING_CUSTOMER', lat: 24.7, lng: 46.6));
      expect(o.status, OrderStatus.AWAITING_CUSTOMER);
      expect(o.lat, 24.7);
      expect(o.hasCoords, isTrue);
      expect(o.failureReason, isNull);

      final noCoords = Order.fromJson(orderJson(failureReason: 'WRONG_ADDRESS'));
      expect(noCoords.hasCoords, isFalse);
      expect(noCoords.failureReason, FailureReason.WRONG_ADDRESS);
    });
  });

  group('ApiClient', () {
    test('login parses token and user, sends phone+password', () async {
      late http.Request sent;
      final api = ApiClient('http://api', client: MockClient((req) async {
        sent = req;
        return json({
          'accessToken': 'jwt-1',
          'user': {'id': 'u1', 'name': 'Driver One', 'role': 'DRIVER'},
        }, 201);
      }));

      final res = await api.login('+966500000002', 'driver123');

      expect(sent.url.toString(), 'http://api/auth/login');
      expect(jsonDecode(sent.body), {'phone': '+966500000002', 'password': 'driver123'});
      expect(res.token, 'jwt-1');
      expect(res.user.name, 'Driver One');
    });

    test('login with a non-driver role throws NotDriverException', () async {
      final api = ApiClient('http://api', client: MockClient((_) async => json({
            'accessToken': 'jwt-admin',
            'user': {'id': 'a1', 'name': 'Admin', 'role': 'ADMIN'},
          }, 201)));

      expect(api.login('+966500000001', 'admin123'), throwsA(isA<NotDriverException>()));
    });

    test('409 maps the API message (string or list)', () async {
      final api = ApiClient('http://api', client: MockClient((req) async {
        if (req.url.path.endsWith('/deliver')) {
          return json({'statusCode': 409, 'message': 'Cannot apply DELIVER to an order in status DELIVERED'}, 409);
        }
        return json({'statusCode': 400, 'message': ['reason must be one of', 'note too long']}, 400);
      }))
        ..token = 't';

      await expectLater(
        api.deliver('o1'),
        throwsA(isA<ApiException>()
            .having((e) => e.status, 'status', 409)
            .having((e) => e.message, 'message', contains('DELIVERED'))),
      );
      await expectLater(
        api.fail('o1', FailureReason.REFUSED, null),
        throwsA(isA<ApiException>().having((e) => e.message, 'message', 'reason must be one of\nnote too long')),
      );
    });

    test('sends bearer token, fail body has reason + note; parses order', () async {
      late http.Request sent;
      final api = ApiClient('http://api', client: MockClient((req) async {
        sent = req;
        return json(orderJson(status: 'AWAITING_CUSTOMER'), 201);
      }))
        ..token = 'jwt-1';

      final o = await api.fail('o1', FailureReason.NOT_ANSWERING, 'rang twice');

      expect(sent.url.path, '/orders/o1/fail');
      expect(sent.headers['Authorization'], 'Bearer jwt-1');
      expect(jsonDecode(sent.body), {'reason': 'NOT_ANSWERING', 'note': 'rang twice'});
      expect(o.status, OrderStatus.AWAITING_CUSTOMER);
    });

    test('401 → ApiException.status == 401 and onUnauthorized fires', () async {
      var fired = 0;
      final api = ApiClient('http://api', client: MockClient((_) async => json({'statusCode': 401, 'message': 'Unauthorized'}, 401)))
        ..token = 'expired'
        ..onUnauthorized = () => fired++;

      await expectLater(api.myOrders(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
      expect(fired, 1);
    });

    test('401 on login is a bad-credentials error, not a session expiry', () async {
      var fired = 0;
      final api = ApiClient('http://api', client: MockClient((_) async => json({'statusCode': 401, 'message': 'Invalid phone or password'}, 401)))
        ..onUnauthorized = () => fired++;

      await expectLater(api.login('+966500000002', 'nope'), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
      expect(fired, 0);
    });

    test('network failure → ApiException with status 0', () async {
      final api = ApiClient('http://api', client: MockClient((_) async => throw http.ClientException('refused')));
      await expectLater(api.myOrders(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 0)));
    });
  });

  group('SessionController', () {
    setUp(() => SharedPreferences.setMockInitialValues({}));

    ApiClient apiReturning(int Function(http.Request) status) => ApiClient('http://api', client: MockClient((req) async {
          if (req.url.path == '/auth/login') {
            return json({
              'accessToken': 'jwt-1',
              'user': {'id': 'u1', 'name': 'Driver One', 'role': 'DRIVER'},
            }, 201);
          }
          return json({'statusCode': status(req), 'message': 'Unauthorized'}, status(req));
        }));

    test('login persists the token; restore() brings it back', () async {
      final prefs = await SharedPreferences.getInstance();
      final s = SessionController(apiReturning((_) => 200), prefs);
      await s.login('+966500000002', 'driver123');
      expect(s.isLoggedIn, isTrue);
      expect(prefs.getString('token'), 'jwt-1');

      final api2 = apiReturning((_) => 200);
      final restored = SessionController(api2, prefs)..restore();
      expect(restored.isLoggedIn, isTrue);
      expect(restored.user?.name, 'Driver One');
      expect(api2.token, 'jwt-1');
    });

    test('a 401 from any call logs out with a session-expired notice', () async {
      final prefs = await SharedPreferences.getInstance();
      final api = apiReturning((_) => 401);
      final s = SessionController(api, prefs);
      await s.login('+966500000002', 'driver123');

      await expectLater(api.myOrders(), throwsA(isA<ApiException>()));

      expect(s.isLoggedIn, isFalse);
      expect(s.notice, SessionNotice.expired);
      expect(prefs.getString('token'), isNull);
      expect(api.token, isNull);
    });
  });
}
