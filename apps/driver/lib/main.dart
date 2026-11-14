import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'data/api_client.dart';
import 'data/live_client.dart';
import 'l10n/strings.dart';
import 'state/locale_controller.dart';
import 'state/orders_controller.dart';
import 'state/session.dart';
import 'ui/login_screen.dart';
import 'ui/orders_screen.dart';
import 'ui/theme.dart';

/// `flutter run --dart-define=API_URL=http://<host>:3000`. The default reaches the
/// host machine from the Android emulator.
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:3000');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  final api = ApiClient(apiUrl);
  final session = SessionController(api, prefs)..restore();
  runApp(DriverApp(
    session: session,
    orders: OrdersController(api, LiveClient(apiUrl)),
    locale: LocaleController(prefs),
  ));
}

class DriverApp extends StatefulWidget {
  const DriverApp({super.key, required this.session, required this.orders, required this.locale});

  final SessionController session;
  final OrdersController orders;
  final LocaleController locale;

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> {
  String? _startedFor;

  @override
  void initState() {
    super.initState();
    widget.session.addListener(_syncOrders);
    _syncOrders();
  }

  @override
  void dispose() {
    widget.session.removeListener(_syncOrders);
    super.dispose();
  }

  /// Connect live + load orders on login; tear down on logout (incl. 401 expiry).
  void _syncOrders() {
    final token = widget.session.token;
    if (token == _startedFor) return;
    _startedFor = token;
    if (token == null) {
      widget.orders.stop();
    } else {
      widget.orders.start(token);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.session, widget.locale]),
      builder: (context, _) => MaterialApp(
        debugShowCheckedModeBanner: false,
        onGenerateTitle: (ctx) => AppStrings.of(ctx).appTitle,
        theme: buildTheme(Brightness.light),
        darkTheme: buildTheme(Brightness.dark),
        locale: widget.locale.locale,
        supportedLocales: AppStrings.supportedLocales,
        localizationsDelegates: AppStrings.delegates,
        home: widget.session.isLoggedIn
            ? OrdersScreen(
                key: ValueKey(widget.session.token),
                session: widget.session,
                orders: widget.orders,
                locale: widget.locale,
              )
            : LoginScreen(session: widget.session, locale: widget.locale),
      ),
    );
  }
}
