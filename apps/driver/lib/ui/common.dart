import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/api_client.dart';
import '../data/models.dart';
import '../l10n/strings.dart';
import '../state/locale_controller.dart';

/// Opens an external URL (tel:, maps). Injected so widget tests can capture it.
typedef Launcher = Future<bool> Function(Uri uri);

Future<bool> defaultLaunch(Uri uri) => launchUrl(uri, mode: LaunchMode.externalApplication);

Uri telUri(String phone) => Uri(scheme: 'tel', path: phone);

/// OpenStreetMap in the browser — free, no SDK/API key.
Uri osmUri(Order o) => Uri.https('www.openstreetmap.org', '/', {
      'mlat': '${o.lat}',
      'mlon': '${o.lng}',
    }).replace(fragment: 'map=17/${o.lat}/${o.lng}');

Future<void> openExternal(BuildContext context, Launcher launch, Uri uri) async {
  final s = AppStrings.of(context);
  final messenger = ScaffoldMessenger.of(context);
  var ok = false;
  try {
    ok = await launch(uri);
  } catch (_) {
    ok = false;
  }
  if (!ok) messenger.showSnackBar(SnackBar(content: Text(s.couldNotOpen)));
}

/// User-facing text for an API error.
String errorText(AppStrings s, Object e) {
  if (e is NotDriverException) return s.notDriver;
  if (e is ApiException) {
    if (e.isNetwork) return s.network;
    return e.message;
  }
  return '$e';
}

class LanguageToggle extends StatelessWidget {
  const LanguageToggle({super.key, required this.locale});
  final LocaleController locale;

  @override
  Widget build(BuildContext context) => TextButton.icon(
        key: const Key('lang-toggle'),
        onPressed: locale.toggle,
        icon: const Icon(Icons.translate, size: 18),
        label: Text(AppStrings.of(context).otherLanguage),
      );
}

/// Phone numbers stay LTR inside Arabic text.
class LtrText extends StatelessWidget {
  const LtrText(this.text, {super.key, this.style});
  final String text;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) =>
      Directionality(textDirection: TextDirection.ltr, child: Text(text, style: style));
}
