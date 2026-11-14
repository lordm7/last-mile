# Driver App Implementation Plan (Plan 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flutter driver app: login, today's orders, order detail with call/map, status buttons, "Did the customer take it?" Yes / No + reason + note, live "call the customer now" prompt; Arabic + English with RTL.

**Architecture:** `apps/driver`, plain Flutter with `ChangeNotifier` state (no codegen). Layers: `data/` (ApiClient over `http`, models, LiveClient over `socket_io_client`), `state/` (SessionController, OrdersController), `ui/` (screens). Localization via a hand-written `AppStrings` map for en/ar (no gen-l10n step) + `flutter_localizations` for RTL/material.

**Tech Stack:** Flutter 3.50, http, socket_io_client, shared_preferences, url_launcher, flutter_localizations.

**Spec:** `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`

## Global Constraints
- API base via `--dart-define=API_URL=...`, default `http://10.0.2.2:3000` (Android emulator → host).
- Endpoints (existing): `POST /auth/login {phone,password}` → `{accessToken,user:{id,name,role}}` (reject non-DRIVER in app); `GET /driver/orders`; `POST /orders/:id/{pickup|arrive|deliver}`; `POST /orders/:id/fail {reason, note?}` with reason ∈ NOT_ANSWERING|DAMAGED|WRONG_ADDRESS|REFUSED. Socket.IO namespace `/live`, `auth:{token}`, events `order.updated`, `driver.callPrompt`.
- Driver actions per status: ASSIGNED→Picked up; PICKED_UP→Arrived; ARRIVED/AWAITING_CUSTOMER→Delivered? Yes/No.
- Maps: open `https://www.openstreetmap.org/?mlat=..&mlon=..` or `geo:` link; no paid SDK.

## Review Focus
- 401 from any call (token expired) → back to login with message (test Task 1).
- Action rejected 409 (state changed elsewhere) → snackbar with API message, list refreshes (test Task 2).
- Order without coords → map button hidden, address text still shown (test Task 3).
- Call prompt for an order no longer in the list → still shown with code (test Task 2).
- Arabic locale → whole UI RTL and translated, including reasons (test Task 3).

---

### Task 1: Project, models, ApiClient, session
**Files:** `apps/driver/` (flutter create), `lib/data/models.dart`, `lib/data/api_client.dart`, `lib/state/session.dart`; Test `test/api_client_test.dart`
**Produces:** `Order.fromJson`, `OrderStatus`/`FailureReason` as Dart enums by name; `ApiClient(baseUrl, {http.Client? client})` with `login`, `myOrders`, `pickup/arrive/deliver(id)`, `fail(id, reason, note)`, throwing `ApiException(status, message)`; `SessionController` persists token in shared_preferences, `logout()` on 401.
- [ ] Tests with `MockClient`: login parses token; non-driver role throws; 409 maps message; 401 → `ApiException.status == 401`.

### Task 2: Orders state + live client
**Files:** `lib/data/live_client.dart`, `lib/state/orders_controller.dart`; Test `test/orders_controller_test.dart`
**Produces:** `OrdersController(api, live)`: `orders`, `loading`, `error`, `refresh()`, `act(order, action)`; `callPrompts` stream → UI dialog; merges `order.updated` by id (drops terminal statuses from the "active" view but keeps in "done").
- [ ] Tests with a fake api/live: update merges; 409 sets error + refreshes; prompt emitted.

### Task 3: UI + i18n
**Files:** `lib/main.dart`, `lib/l10n/strings.dart`, `lib/ui/login_screen.dart`, `lib/ui/orders_screen.dart`, `lib/ui/order_detail_screen.dart`, `lib/ui/fail_sheet.dart`, `lib/ui/status_chip.dart`; Test `test/widget_test.dart`
- [ ] Widget tests: login form validation; detail shows correct buttons per status; fail sheet requires a reason; Arabic → `Directionality.of == rtl` and Arabic labels; no coords → no map button.
- [ ] `flutter analyze` clean, `flutter test` PASS.
