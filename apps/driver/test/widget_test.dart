import 'dart:convert';

import 'package:driver/data/api_client.dart';
import 'package:driver/data/models.dart';
import 'package:driver/l10n/strings.dart';
import 'package:driver/main.dart';
import 'package:driver/state/locale_controller.dart';
import 'package:driver/state/orders_controller.dart';
import 'package:driver/state/session.dart';
import 'package:driver/ui/login_screen.dart';
import 'package:driver/ui/order_detail_screen.dart';
import 'package:driver/ui/orders_screen.dart';
import 'package:driver/ui/theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers.dart';

Widget harness(Widget child, {Locale locale = const Locale('en')}) => MaterialApp(
      theme: buildTheme(Brightness.light),
      locale: locale,
      supportedLocales: AppStrings.supportedLocales,
      localizationsDelegates: AppStrings.delegates,
      home: child,
    );

void main() {
  late SharedPreferences prefs;
  late List<Uri> launched;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = await SharedPreferences.getInstance();
    launched = [];
  });

  Future<bool> fakeLaunch(Uri uri) async {
    launched.add(uri);
    return true;
  }

  group('LoginScreen', () {
    SessionController session(http.Client client) => SessionController(ApiClient('http://api', client: client), prefs);

    testWidgets('validates phone and password before calling the API', (tester) async {
      var calls = 0;
      final s = session(MockClient((_) async {
        calls++;
        return http.Response('{}', 500);
      }));
      await tester.pumpWidget(harness(LoginScreen(session: s, locale: LocaleController(prefs))));

      // Nothing prefilled.
      for (final k in ['phone', 'password']) {
        final field = find.descendant(of: find.byKey(Key(k)), matching: find.byType(EditableText));
        expect(tester.widget<EditableText>(field).controller.text, isEmpty);
      }

      await tester.tap(find.byKey(const Key('login-submit')));
      await tester.pump();
      expect(find.text('Enter your phone number'), findsOneWidget);
      expect(find.text('Enter your password'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('phone')), '0500');
      await tester.enterText(find.byKey(const Key('password')), 'x');
      await tester.tap(find.byKey(const Key('login-submit')));
      await tester.pump();
      expect(find.textContaining('international format'), findsOneWidget);
      expect(calls, 0);
    });

    testWidgets('shows API errors: wrong password, non-driver', (tester) async {
      var role = 'ADMIN';
      final s = session(MockClient((req) async {
        final body = jsonDecode(req.body) as Map;
        if (body['password'] != 'driver123') {
          return http.Response(jsonEncode({'statusCode': 401, 'message': 'Invalid phone or password'}), 401);
        }
        return http.Response(jsonEncode({'accessToken': 't', 'user': {'id': 'u', 'name': 'N', 'role': role}}), 201);
      }));
      await tester.pumpWidget(harness(LoginScreen(session: s, locale: LocaleController(prefs))));

      await tester.enterText(find.byKey(const Key('phone')), '+966500000002');
      await tester.enterText(find.byKey(const Key('password')), 'wrong');
      await tester.tap(find.byKey(const Key('login-submit')));
      await tester.pumpAndSettle();
      expect(find.text('Wrong phone or password.'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('password')), 'driver123');
      await tester.tap(find.byKey(const Key('login-submit')));
      await tester.pumpAndSettle();
      expect(find.text('This app is for drivers only.'), findsOneWidget);
      expect(s.isLoggedIn, isFalse);
    });

    testWidgets('session-expired notice is shown after a 401 logout', (tester) async {
      final s = session(MockClient((_) async => http.Response('', 401)));
      await s.logout(notice: SessionNotice.expired);
      await tester.pumpWidget(harness(LoginScreen(session: s, locale: LocaleController(prefs))));
      expect(find.text('Your session expired. Please sign in again.'), findsOneWidget);
    });
  });

  group('OrderDetailScreen', () {
    Future<(FakeApi, OrdersController)> pumpDetail(
      WidgetTester tester,
      Order o, {
      Locale locale = const Locale('en'),
    }) async {
      final api = FakeApi([o]);
      final c = OrdersController(api, FakeLive());
      await c.refresh();
      await tester.pumpWidget(harness(
        OrderDetailScreen(orders: c, initial: o, launch: fakeLaunch),
        locale: locale,
      ));
      return (api, c);
    }

    testWidgets('shows the right action buttons per status', (tester) async {
      final expected = <OrderStatus, List<String>>{
        OrderStatus.ASSIGNED: ['action-pickup'],
        OrderStatus.PICKED_UP: ['action-arrive'],
        OrderStatus.ARRIVED: ['action-yes', 'action-no'],
        OrderStatus.AWAITING_CUSTOMER: ['action-yes', 'action-no'],
        OrderStatus.ADDRESS_PENDING: [],
        OrderStatus.DELIVERED: [],
        OrderStatus.CANCELLED: [],
      };
      const all = ['action-pickup', 'action-arrive', 'action-yes', 'action-no'];
      for (final MapEntry(key: status, value: keys) in expected.entries) {
        await pumpDetail(tester, order(status: status));
        for (final k in all) {
          expect(find.byKey(Key(k)), keys.contains(k) ? findsOneWidget : findsNothing, reason: '$status / $k');
        }
        if (keys.contains('action-yes')) expect(find.text('Did the customer take it?'), findsOneWidget);
      }
    });

    testWidgets('tapping Picked up calls the API and the button advances', (tester) async {
      final (api, _) = await pumpDetail(tester, order(id: 'x', status: OrderStatus.ASSIGNED));
      await tester.tap(find.byKey(const Key('action-pickup')));
      await tester.pumpAndSettle();
      expect(api.calls, ['pickup:x']);
      expect(find.byKey(const Key('action-arrive')), findsOneWidget);
    });

    testWidgets('409 → snackbar with the API message', (tester) async {
      final (api, _) = await pumpDetail(tester, order(status: OrderStatus.ARRIVED));
      api.nextError = const ApiException(409, 'Cannot apply DELIVER to an order in status CANCELLED');
      await tester.tap(find.byKey(const Key('action-yes')));
      await tester.pumpAndSettle();
      expect(find.widgetWithText(SnackBar, 'Cannot apply DELIVER to an order in status CANCELLED'), findsOneWidget);
    });

    testWidgets('fail sheet requires a reason, then sends reason + note', (tester) async {
      final (api, _) = await pumpDetail(tester, order(id: 'f', status: OrderStatus.ARRIVED));
      await tester.tap(find.byKey(const Key('action-no')));
      await tester.pumpAndSettle();

      FilledButton submit() => tester.widget<FilledButton>(find.byKey(const Key('fail-submit')));
      expect(submit().onPressed, isNull);
      for (final r in ['Customer not answering', 'Package damaged', 'Wrong address', 'Customer refused']) {
        expect(find.text(r), findsOneWidget);
      }

      await tester.tap(find.text('Customer not answering'));
      await tester.pump();
      expect(submit().onPressed, isNotNull);
      await tester.enterText(find.byKey(const Key('fail-note')), 'rang twice');
      await tester.tap(find.byKey(const Key('fail-submit')));
      await tester.pumpAndSettle();

      expect(api.calls, ['fail-NOT_ANSWERING-rang twice:f']);
    });

    testWidgets('no coords → no map button, address still shown; call uses tel:', (tester) async {
      await pumpDetail(tester, order(status: OrderStatus.ASSIGNED));
      expect(find.byKey(const Key('map-button')), findsNothing);
      expect(find.text('12 King Fahd Rd, Riyadh'), findsOneWidget);

      await tester.tap(find.byKey(const Key('call-button')));
      expect(launched.single.scheme, 'tel');
    });

    testWidgets('with coords → map button opens OpenStreetMap', (tester) async {
      await pumpDetail(tester, order(status: OrderStatus.ASSIGNED, lat: 24.7136, lng: 46.6753));
      await tester.tap(find.byKey(const Key('map-button')));
      expect(launched.single.host, 'www.openstreetmap.org');
      expect(launched.single.queryParameters['mlat'], '24.7136');
      expect(launched.single.queryParameters['mlon'], '46.6753');
    });

    testWidgets('Arabic → RTL and translated, including reasons', (tester) async {
      await pumpDetail(tester, order(status: OrderStatus.ARRIVED), locale: const Locale('ar'));
      final ctx = tester.element(find.byType(OrderDetailScreen));
      expect(Directionality.of(ctx), TextDirection.rtl);
      expect(find.text('هل استلم العميل الطلب؟'), findsOneWidget);
      expect(find.text('عند العميل'), findsOneWidget); // status chip

      await tester.tap(find.byKey(const Key('action-no')));
      await tester.pumpAndSettle();
      for (final r in ['العميل لا يرد', 'الطلب تالف', 'العنوان خاطئ', 'العميل رفض الاستلام']) {
        expect(find.text(r), findsOneWidget);
      }
      expect(find.text('Customer not answering'), findsNothing);
    });
  });

  group('OrdersScreen', () {
    Future<(FakeApi, FakeLive, OrdersController, LocaleController)> pumpOrders(WidgetTester tester, List<Order> list) async {
      final api = FakeApi(list);
      final live = FakeLive();
      final c = OrdersController(api, live);
      final session = SessionController(ApiClient('http://api', client: MockClient((_) async => http.Response('', 500))), prefs);
      final locale = LocaleController(prefs);
      await c.start('t');
      await tester.pumpWidget(ListenableBuilder(
        listenable: locale,
        builder: (_, _) => harness(
          OrdersScreen(session: session, orders: c, locale: locale, launch: fakeLaunch),
          locale: locale.locale,
        ),
      ));
      await tester.pumpAndSettle();
      return (api, live, c, locale);
    }

    testWidgets('lists active orders; finished ones go to Done', (tester) async {
      final (api, live, _, _) = await pumpOrders(tester, [
        order(code: 'ORD-A', status: OrderStatus.ASSIGNED),
        order(code: 'ORD-B', status: OrderStatus.ARRIVED),
      ]);
      expect(find.text('ORD-A'), findsOneWidget);
      expect(find.text('ORD-B'), findsOneWidget);

      live.pushUpdate(api.orders[1].copyWith(status: OrderStatus.DELIVERED));
      await tester.pumpAndSettle();
      expect(find.text('ORD-B'), findsNothing);

      await tester.tap(find.byKey(const Key('tab-done')));
      await tester.pumpAndSettle();
      expect(find.text('ORD-B'), findsOneWidget);
    });

    testWidgets('call prompt shows a dialog with the code, even for an unknown order', (tester) async {
      final (_, live, _, _) = await pumpOrders(tester, [order(code: 'ORD-A')]);
      live.pushPrompt(order(code: 'ORD-GONE', status: OrderStatus.AWAITING_CUSTOMER));
      await tester.pumpAndSettle();

      expect(find.text('Call the customer now'), findsOneWidget);
      expect(find.textContaining('ORD-GONE'), findsWidgets);
      await tester.tap(find.byKey(const Key('prompt-call')));
      await tester.pumpAndSettle();
      expect(launched.single.scheme, 'tel');
      expect(find.text('Call the customer now'), findsNothing);
    });

    testWidgets('language toggle switches to Arabic RTL', (tester) async {
      await pumpOrders(tester, [order(code: 'ORD-A')]);
      expect(find.text("Today's orders"), findsOneWidget);

      await tester.tap(find.byKey(const Key('lang-toggle')));
      await tester.pumpAndSettle();

      expect(find.text('طلبات اليوم'), findsOneWidget);
      expect(Directionality.of(tester.element(find.byType(OrdersScreen))), TextDirection.rtl);
      expect(prefs.getString('lang'), 'ar');
    });
  });

  testWidgets('DriverApp: a 401 while loading orders sends the driver back to login with a message', (tester) async {
    SharedPreferences.setMockInitialValues({
      'token': 'expired-jwt',
      'user': jsonEncode({'id': 'u1', 'name': 'Driver One', 'role': 'DRIVER'}),
    });
    final prefs = await SharedPreferences.getInstance();
    final api = ApiClient('http://api', client: MockClient((_) async => http.Response(jsonEncode({'statusCode': 401, 'message': 'Unauthorized'}), 401)));
    final session = SessionController(api, prefs)..restore();
    final live = FakeLive();
    expect(session.isLoggedIn, isTrue);

    await tester.pumpWidget(DriverApp(session: session, orders: OrdersController(api, live), locale: LocaleController(prefs)));
    await tester.pumpAndSettle();

    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.text('Your session expired. Please sign in again.'), findsOneWidget);
    expect(live.connectedWith, isNull);
  });
}
