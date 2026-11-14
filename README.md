# Last Mile: delivery follow-up automation

When a delivery fails, someone usually has to chase the customer by hand. This project automates that follow-up.

- The **customer** gets WhatsApp/SMS updates with a link to a live tracking page. No app or login needed.
- The **driver app** records *"Did the customer take it?"* If the answer is no, the driver gives a reason.
- **Each failure reason starts its own recovery flow** on timers that survive restarts:

| Reason | What happens automatically |
|---|---|
| Customer not answering | The customer gets a WhatsApp reminder. After **3 min** the driver is prompted to call. A second "no answer" reschedules the order and sends the customer a link to pick a time. |
| Wrong address | The customer gets a link to fix the address on a map. If it's fixed within **15 min**, the driver continues. If not, the order is rescheduled. |
| Damaged | The order is returned to the seller, a replacement order is created, and the customer is told. |
| Refused | The order is cancelled and returned, and the customer is told. |

An **operations dashboard** shows every delivery live and reports where and why deliveries fail.

## Architecture

```mermaid
flowchart LR
  D[Flutter driver app<br/>Arabic + English, RTL] -- REST + Socket.IO --> API
  W[Next.js web<br/>/admin dashboard<br/>/t/:token customer page] -- REST + Socket.IO --> API
  API[NestJS API<br/>state machine + failure rules] --> PG[(PostgreSQL<br/>Prisma)]
  API --> Q[BullMQ on Redis<br/>delayed timers]
  Q --> API
  API --> N[Notifier<br/>Twilio WhatsApp → SMS<br/>console in dev]
```

| Part | Path | Stack |
|---|---|---|
| API | `apps/api` | NestJS 10, Prisma + PostgreSQL, BullMQ + Redis, Socket.IO, JWT (admin / driver roles) |
| Web | `apps/web` | Next.js 16 App Router, React 19, Leaflet + OpenStreetMap |
| Driver app | `apps/driver` | Flutter, `http`, `socket_io_client` |

Design decisions worth reading:
- **Order lifecycle as a table-driven state machine** (`apps/api/src/orders/order-state.ts`). Every transition is either allowed or rejected with a 409, and each one is written to an `order_events` timeline.
- **Failure rules are a pure function** (`apps/api/src/orders/failure-rules.ts`). It turns *(status, action)* into *(new status, messages to send, timers to start)*, so every rule is unit-tested without a database.
- **Timers are BullMQ delayed jobs**, not `setTimeout`. They survive an API restart, and they're cancelled whenever the order changes state first.
- **The notifier is an interface.** Twilio is used in production; a console adapter is used in dev and tests, so the demo costs nothing.

## Run it

**Everything in Docker** (demo timings: call prompt after 10 s, 2 minutes to fix an address):

```bash
docker compose --profile full up --build
```

Then open http://localhost:3001/admin and sign in with the admin account below. Customer messages, including their tracking links, are printed in the `api` container log: `docker compose logs -f api`.

**Local development:**

```bash
docker compose up -d                      # Postgres + Redis only
cd apps/api && cp .env.example .env && npm install
npx prisma migrate dev && npx prisma db seed
npm run start:dev                         # API on :3000
cd ../web && npm install && npm run dev   # web on :3001
cd ../driver && flutter run --dart-define=API_URL=http://10.0.2.2:3000   # Android emulator
```

Demo accounts (seed data):

| Role | Phone | Password |
|---|---|---|
| Admin | `+966500000001` | `admin123` |
| Driver Khalid | `+966500000002` | `driver123` |
| Driver Omar | `+966500000003` | `driver123` |

## Two-minute demo

1. Open the dashboard and **assign** ORD-1001 to Khalid.
2. In the driver app, open ORD-1001 and tap **Picked up**. The API log shows the "on the way" WhatsApp message with the tracking link.
3. Tap **Arrived**, then **No → Customer not answering**. The customer is sent a reminder, and 10 s later the driver app shows **"Call the customer now"**.
4. Tap **No → Customer not answering** again. The order moves to *Rescheduled*.
5. Open the tracking link from the log and **pick a new time**. The dashboard row and timeline update live.
6. Open **Failure report** to see failures by reason and by driver.

## Tests

```bash
cd apps/api && npm test && npm run test:e2e   # unit + e2e (needs Docker; first: npm run test:db:prepare)
cd apps/web && npm test                       # Vitest + Testing Library
cd apps/driver && flutter test
```

CI (`.github/workflows/ci.yml`) runs all three on every push.
