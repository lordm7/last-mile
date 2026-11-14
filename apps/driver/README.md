# Driver app (Flutter)

The driver side of the delivery follow-up system. Drivers sign in, see today's orders, and mark each one Picked up, then Arrived, then "Did the customer take it?" Yes or No. A No needs a reason (not answering / damaged / wrong address / refused) and can carry an optional note. The app shows a live "Call the customer now" prompt when the API pushes one. It runs in English and Arabic (RTL) and has a language toggle in the app bar.

## Run against the local API

1. Start the backend first (from the repo root): `docker compose up -d`, then in `apps/api` run `npm run start:dev`. The API listens on port 3000.
2. From `apps/driver`:

```sh
flutter pub get

# Android emulator: the default API_URL is http://10.0.2.2:3000 (the emulator's alias for your machine)
flutter run

# Chrome / iOS simulator: the API is on localhost
flutter run -d chrome --dart-define=API_URL=http://localhost:3000

# A real phone on the same Wi-Fi: use your machine's LAN IP
flutter run --dart-define=API_URL=http://192.168.1.20:3000
```

Seed driver login: `+966500000002` / `driver123` (a second driver is `+966500000003`). The admin account is rejected because this app is for drivers only.

Note: the dev builds allow plain HTTP. Android sets `usesCleartextTraffic` and iOS sets `NSAllowsArbitraryLoads`. Remove both before you ship a real build.

## Tests

```sh
flutter analyze
flutter test
```

- `test/api_client_test.dart` covers models, the HTTP client (login, errors, 401), and the session (token persistence, logout on 401).
- `test/orders_controller_test.dart` covers live merges, the active/done split, 409 → error + resync, and call prompts.
- `test/widget_test.dart` covers login validation, the buttons for each status, the fail sheet, map/call links, Arabic RTL, the call-prompt dialog, and the 401 → login redirect.

## Structure

```
lib/
  data/    models.dart (Order + enums), api_client.dart (REST), live_client.dart (Socket.IO /live)
  state/   session.dart, orders_controller.dart, locale_controller.dart   (ChangeNotifier, no codegen)
  l10n/    strings.dart (hand-written en/ar strings)
  ui/      login, orders list, order detail, fail sheet, status chip, theme
```

`GET /driver/orders` returns only active orders. The "Done" tab lists orders that finished during the current session.

Maps open OpenStreetMap in the browser (`https://www.openstreetmap.org/?mlat=..&mlon=..`), so there is no paid SDK or API key. The map button appears only when the order has coordinates.
