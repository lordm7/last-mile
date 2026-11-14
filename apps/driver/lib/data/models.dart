// Enum values mirror the API's Prisma enums 1:1 so they parse/serialize by name.
// ignore_for_file: constant_identifier_names

enum OrderStatus {
  CREATED,
  ASSIGNED,
  PICKED_UP,
  ARRIVED,
  AWAITING_CUSTOMER,
  DELIVERED,
  RESCHEDULED,
  ADDRESS_PENDING,
  RETURNED,
  CANCELLED;

  /// Statuses the API returns from `GET /driver/orders` (DRIVER_ACTIVE_STATUSES).
  bool get isActiveForDriver => const {
        ASSIGNED,
        PICKED_UP,
        ARRIVED,
        AWAITING_CUSTOMER,
        ADDRESS_PENDING,
      }.contains(this);
}

enum FailureReason { NOT_ANSWERING, DAMAGED, WRONG_ADDRESS, REFUSED }

enum Role { ADMIN, DRIVER }

class User {
  const User({required this.id, required this.name, required this.role});

  final String id;
  final String name;
  final Role role;

  factory User.fromJson(Map<String, dynamic> j) => User(
        id: j['id'] as String,
        name: j['name'] as String,
        role: Role.values.byName(j['role'] as String),
      );

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'role': role.name};
}

class LoginResult {
  const LoginResult(this.token, this.user);
  final String token;
  final User user;
}

class Order {
  const Order({
    required this.id,
    required this.code,
    required this.customerName,
    required this.customerPhone,
    required this.address,
    required this.status,
    required this.trackingToken,
    required this.createdAt,
    required this.updatedAt,
    this.lat,
    this.lng,
    this.failureReason,
    this.driverId,
    this.scheduledFor,
    this.parentOrderId,
    this.addressDeadline,
  });

  final String id;
  final String code;
  final String customerName;
  final String customerPhone;
  final String address;
  final double? lat;
  final double? lng;
  final OrderStatus status;
  final FailureReason? failureReason;
  final String? driverId;
  final String trackingToken;
  final DateTime? scheduledFor;
  final String? parentOrderId;
  final DateTime? addressDeadline;
  final DateTime createdAt;
  final DateTime updatedAt;

  bool get hasCoords => lat != null && lng != null;

  factory Order.fromJson(Map<String, dynamic> j) {
    DateTime? date(String k) => j[k] == null ? null : DateTime.parse(j[k] as String);
    double? num_(String k) => (j[k] as num?)?.toDouble();
    final reason = j['failureReason'] as String?;
    return Order(
      id: j['id'] as String,
      code: j['code'] as String,
      customerName: j['customerName'] as String,
      customerPhone: j['customerPhone'] as String,
      address: j['address'] as String,
      lat: num_('lat'),
      lng: num_('lng'),
      status: OrderStatus.values.byName(j['status'] as String),
      failureReason: reason == null ? null : FailureReason.values.byName(reason),
      driverId: j['driverId'] as String?,
      trackingToken: j['trackingToken'] as String,
      scheduledFor: date('scheduledFor'),
      parentOrderId: j['parentOrderId'] as String?,
      addressDeadline: date('addressDeadline'),
      createdAt: date('createdAt')!,
      updatedAt: date('updatedAt')!,
    );
  }

  Order copyWith({OrderStatus? status, FailureReason? failureReason}) => Order(
        id: id,
        code: code,
        customerName: customerName,
        customerPhone: customerPhone,
        address: address,
        lat: lat,
        lng: lng,
        status: status ?? this.status,
        failureReason: failureReason ?? this.failureReason,
        driverId: driverId,
        trackingToken: trackingToken,
        scheduledFor: scheduledFor,
        parentOrderId: parentOrderId,
        addressDeadline: addressDeadline,
        createdAt: createdAt,
        updatedAt: updatedAt,
      );
}
