import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// In-app language (en/ar), persisted. Arabic switches the whole UI to RTL.
class LocaleController extends ChangeNotifier {
  LocaleController(this._prefs) : _locale = Locale(_prefs.getString(_key) == 'ar' ? 'ar' : 'en');

  static const _key = 'lang';
  final SharedPreferences _prefs;
  Locale _locale;

  Locale get locale => _locale;
  bool get isArabic => _locale.languageCode == 'ar';

  void toggle() => set(isArabic ? 'en' : 'ar');

  void set(String code) {
    if (code == _locale.languageCode) return;
    _locale = Locale(code);
    _prefs.setString(_key, code);
    notifyListeners();
  }
}
