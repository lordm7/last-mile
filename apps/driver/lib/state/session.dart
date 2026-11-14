import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/api_client.dart';
import '../data/models.dart';

/// Why the user is looking at the login screen (shown as a banner there).
enum SessionNotice { expired }

/// Who is logged in. Persists the JWT; any 401 from the API logs out.
class SessionController extends ChangeNotifier {
  SessionController(this.api, this._prefs) {
    api.onUnauthorized = () => logout(notice: SessionNotice.expired);
  }

  static const _tokenKey = 'token';
  static const _userKey = 'user';

  final ApiClient api;
  final SharedPreferences _prefs;

  String? _token;
  User? _user;
  SessionNotice? _notice;

  String? get token => _token;
  User? get user => _user;
  bool get isLoggedIn => _token != null;
  SessionNotice? get notice => _notice;

  /// Loads a saved session (synchronous: SharedPreferences is already in memory).
  void restore() {
    final token = _prefs.getString(_tokenKey);
    final userJson = _prefs.getString(_userKey);
    if (token == null || userJson == null) return;
    try {
      _user = User.fromJson(jsonDecode(userJson) as Map<String, dynamic>);
      _token = token;
      api.token = token;
    } catch (_) {
      _clear();
    }
    notifyListeners();
  }

  /// Throws [ApiException] (incl. [NotDriverException]) on failure.
  Future<void> login(String phone, String password) async {
    final res = await api.login(phone.trim(), password);
    _token = res.token;
    _user = res.user;
    _notice = null;
    api.token = res.token;
    await _prefs.setString(_tokenKey, res.token);
    await _prefs.setString(_userKey, jsonEncode(res.user.toJson()));
    notifyListeners();
  }

  Future<void> logout({SessionNotice? notice}) async {
    if (!isLoggedIn && notice == null) return;
    _notice = notice;
    _clear();
    notifyListeners();
  }

  void _clear() {
    _token = null;
    _user = null;
    api.token = null;
    _prefs.remove(_tokenKey);
    _prefs.remove(_userKey);
  }
}
