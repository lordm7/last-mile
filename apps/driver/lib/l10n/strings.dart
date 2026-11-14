import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;

import '../data/models.dart';

/// Hand-written en/ar strings (no gen-l10n step). Direction comes from the
/// Material localizations: `ar` → RTL everywhere.
class AppStrings {
  const AppStrings._(this.lang);

  final String lang;

  static const supportedLocales = [Locale('en'), Locale('ar')];
  static const delegates = <LocalizationsDelegate<dynamic>>[
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ];

  static AppStrings of(BuildContext context) => forLanguage(Localizations.localeOf(context).languageCode);
  static AppStrings forLanguage(String code) => AppStrings._(code == 'ar' ? 'ar' : 'en');

  bool get isArabic => lang == 'ar';
  String _t(String en, String ar) => isArabic ? ar : en;

  // App / auth
  String get appTitle => _t('Delivery Driver', 'مندوب التوصيل');
  String get signInSubtitle => _t('Sign in to see today\'s deliveries', 'سجّل الدخول لعرض توصيلات اليوم');
  String get signIn => _t('Sign in', 'تسجيل الدخول');
  String get signOut => _t('Sign out', 'تسجيل الخروج');
  String get phone => _t('Phone number', 'رقم الجوال');
  String get password => _t('Password', 'كلمة المرور');
  String get phoneRequired => _t('Enter your phone number', 'أدخل رقم الجوال');
  String get phoneInvalid => _t('Use international format, e.g. +9665…', 'استخدم الصيغة الدولية، مثل ‎+9665…');
  String get passwordRequired => _t('Enter your password', 'أدخل كلمة المرور');
  String get sessionExpired => _t('Your session expired. Please sign in again.', 'انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى.');
  String get notDriver => _t('This app is for drivers only.', 'هذا التطبيق مخصص للمندوبين فقط.');
  String get badCredentials => _t('Wrong phone or password.', 'رقم الجوال أو كلمة المرور غير صحيحة.');
  String get network => _t("Can't reach the server. Check your connection.", 'تعذر الوصول إلى الخادم. تحقق من الاتصال.');
  String get otherLanguage => _t('العربية', 'English');
  String hello(String name) => _t('Hi, $name', 'مرحباً، $name');

  // Orders list
  String get todaysOrders => _t("Today's orders", 'طلبات اليوم');
  String get active => _t('Active', 'النشطة');
  String get done => _t('Done', 'المنتهية');
  String get noActive => _t('No active orders right now', 'لا توجد طلبات نشطة حالياً');
  String get noActiveHint => _t('New assignments appear here automatically.', 'ستظهر الطلبات الجديدة هنا تلقائياً.');
  String get noDone => _t('Nothing finished yet', 'لا توجد طلبات منتهية بعد');
  String get retry => _t('Retry', 'إعادة المحاولة');

  // Detail
  String get customer => _t('Customer', 'العميل');
  String get address => _t('Address', 'العنوان');
  String get call => _t('Call', 'اتصال');
  String get openMap => _t('Open map', 'فتح الخريطة');
  String get pickedUp => _t('Picked up', 'تم الاستلام من المتجر');
  String get arrived => _t('Arrived', 'وصلت');
  String get tookIt => _t('Did the customer take it?', 'هل استلم العميل الطلب؟');
  String get yes => _t('Yes', 'نعم');
  String get no => _t('No', 'لا');
  String get couldNotOpen => _t('Could not open the app', 'تعذر فتح التطبيق');
  String get addressPendingInfo => _t(
        "Waiting for the customer to fix the address. You'll get the new location here.",
        'بانتظار تصحيح العنوان من العميل. سيصلك الموقع الجديد هنا.',
      );
  String get awaitingInfo => _t(
        "A reminder was sent to the customer. You'll be prompted to call them.",
        'تم إرسال تذكير للعميل. سيُطلب منك الاتصال به.',
      );
  String get finishedInfo => _t('This order is finished.', 'هذا الطلب منتهٍ.');
  String lastReason(FailureReason r) => _t('Last attempt: ${reason(r)}', 'المحاولة السابقة: ${reason(r)}');

  // Fail sheet
  String get whyNot => _t("Why wasn't it delivered?", 'لماذا لم يتم التسليم؟');
  String get note => _t('Note (optional)', 'ملاحظة (اختياري)');
  String get submit => _t('Submit', 'إرسال');
  String get cancel => _t('Cancel', 'إلغاء');

  // Call prompt
  String get callNowTitle => _t('Call the customer now', 'اتصل بالعميل الآن');
  String callNowBody(String code, String name) => _t(
        "Order $code: $name hasn't answered yet. Give them a call before rescheduling.",
        'الطلب $code: لم يرد $name بعد. اتصل به قبل إعادة الجدولة.',
      );
  String get later => _t('Later', 'لاحقاً');

  String reason(FailureReason r) => switch (r) {
        FailureReason.NOT_ANSWERING => _t('Customer not answering', 'العميل لا يرد'),
        FailureReason.DAMAGED => _t('Package damaged', 'الطلب تالف'),
        FailureReason.WRONG_ADDRESS => _t('Wrong address', 'العنوان خاطئ'),
        FailureReason.REFUSED => _t('Customer refused', 'العميل رفض الاستلام'),
      };

  String status(OrderStatus s) => switch (s) {
        OrderStatus.CREATED => _t('New', 'جديد'),
        OrderStatus.ASSIGNED => _t('To pick up', 'بانتظار الاستلام'),
        OrderStatus.PICKED_UP => _t('On the way', 'في الطريق'),
        OrderStatus.ARRIVED => _t('At customer', 'عند العميل'),
        OrderStatus.AWAITING_CUSTOMER => _t('Waiting for customer', 'بانتظار العميل'),
        OrderStatus.DELIVERED => _t('Delivered', 'تم التسليم'),
        OrderStatus.RESCHEDULED => _t('Rescheduled', 'أُعيدت جدولته'),
        OrderStatus.ADDRESS_PENDING => _t('Fixing address', 'بانتظار تصحيح العنوان'),
        OrderStatus.RETURNED => _t('Returned', 'مُرتجع'),
        OrderStatus.CANCELLED => _t('Cancelled', 'ملغي'),
      };
}
