# Backend Core (Plan 1 of 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A NestJS API that runs the whole delivery workflow: orders, a state machine, a recovery rule per failure reason, timers, WhatsApp/SMS notifications, auth, public tracking links and live updates. Everything is testable without any UI.

**Architecture:** Pure domain logic (`order-state.ts`, `failure-rules.ts`) holds no I/O and is unit-tested exhaustively. `OrdersService` applies a decision in a single Prisma transaction (status + timeline event), then sends notifications and schedules or cancels BullMQ delayed jobs. A Socket.IO gateway pushes changes to the driver app and the dashboard.

**Tech Stack:** Node 20, NestJS 10, Prisma 5 + PostgreSQL 16, BullMQ + Redis 7, Socket.IO, Twilio SDK, Jest + Supertest, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`

**Later plans:** 2 = customer web page (Next.js `/t/:token`), 3 = Flutter driver app, 4 = admin dashboard + README/CI.

## Global Constraints
- Must demo for free: `NOTIFIER=console` by default; Twilio is used only when `NOTIFIER=twilio`.
- Timer durations come from env: `CALL_PROMPT_DELAY_MS=180000` (3 min), `ADDRESS_FIX_WINDOW_MS=900000` (15 min). Demo config may set them to `10000`.
- WhatsApp first, SMS fallback when the WhatsApp send throws.
- A notification failure is logged and recorded as a `NOTIFY_FAILED` event; it never rolls back a status change.
- Phone numbers are stored in E.164 format (`+9665XXXXXXXX`); reject anything else with 400.
- Public URLs are built from `PUBLIC_WEB_URL` + `/t/<trackingToken>`. The token is 32 random bytes encoded as base64url.
- **Git:** the project is not a git repo yet. Run `git init` and commit only after the user says yes (global CLAUDE.md: no git writes unless asked). If they say no, skip the commit steps.
- All API code lives in `apps/api`; run commands from there unless stated otherwise.

## Review Focus
1. **Double taps and races:** the driver taps "Arrived" twice, or two requests hit the same order. An invalid transition must return 409 with the current status, never 500 or a corrupted state. → Task 2 + Task 6 tests.
2. **Timer fires after the situation changed:** the customer comes to the door before 3 min and the driver marks it delivered. No "call customer" prompt may arrive afterwards, and the address timeout must not reschedule a fixed order. → Task 5 tests.
3. **Bad or expired tracking links:** an unknown token returns 404 with no order data; fixing the address after the window has closed returns 409. → Task 7 tests.
4. **Driver acts on someone else's order:** 403. → Task 6 tests.
5. **WhatsApp down:** the message falls back to SMS. If both fail, the transition still succeeds and a `NOTIFY_FAILED` event is recorded. → Task 4 + Task 5 tests.

---

## File Structure (apps/api/src)
```
main.ts, app.module.ts, config.ts            bootstrap + typed env config
prisma/prisma.service.ts                     PrismaClient wrapper
orders/order-state.ts                        pure state machine
orders/failure-rules.ts                      pure reason → outcome rules
orders/orders.service.ts                     applies transitions, timeline, side-effects
orders/orders.controller.ts                  admin + driver REST
orders/dto.ts                                class-validator DTOs
jobs/timers.queue.ts                         schedule/cancel delayed jobs
jobs/timers.processor.ts                     handles CALL_PROMPT / ADDRESS_TIMEOUT
notifier/notifier.ts                         Notifier interface + templates
notifier/console.notifier.ts, twilio.notifier.ts
auth/                                        login, JWT strategy, RolesGuard
tracking/tracking.controller.ts              public /t/:token endpoints
realtime/events.gateway.ts                   Socket.IO
reports/reports.controller.ts                failure report
```
Root: `docker-compose.yml`, `.env.example`, `.gitignore`. Prisma: `apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`.

---

### Task 1: Scaffold, database schema, seed

**Files:**
- Create: `docker-compose.yml` (services `postgres:16` on port 5432 and `redis:7` on port 6379, with named volumes), `.env.example`, `.gitignore` (`node_modules`, `.env`, `dist`, `.cc-sessions/`, `CLAUDE-Archive.md`)
- Create: `apps/api` via `npx @nestjs/cli new api --package-manager npm --skip-git` run inside `apps/`
- Create: `apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`, `src/prisma/prisma.service.ts`, `src/config.ts`
- Test: `apps/api/test/health.e2e-spec.ts`

**Interfaces:**
- Produces: Prisma models below and `PrismaService` (extends `PrismaClient`); `AppConfig` with `{ databaseUrl, redisUrl, jwtSecret, publicWebUrl, notifier: 'console'|'twilio', callPromptDelayMs, addressFixWindowMs, twilio: {sid, token, whatsappFrom, smsFrom} }`; `GET /health → {status:'ok'}`.

Schema (exact enums and fields; the builder chooses indexes):
```prisma
enum Role { ADMIN DRIVER }
enum OrderStatus { CREATED ASSIGNED PICKED_UP ARRIVED AWAITING_CUSTOMER DELIVERED RESCHEDULED ADDRESS_PENDING RETURNED CANCELLED }
enum FailureReason { NOT_ANSWERING DAMAGED WRONG_ADDRESS REFUSED }
model User  { id String @id @default(cuid()) name String phone String @unique role Role passwordHash String orders Order[] }
model Order { id String @id @default(cuid()) code String @unique customerName String customerPhone String address String lat Float? lng Float?
              status OrderStatus @default(CREATED) failureReason FailureReason? driverId String? driver User? @relation(fields:[driverId], references:[id])
              trackingToken String @unique scheduledFor DateTime? parentOrderId String? addressDeadline DateTime? createdAt DateTime @default(now()) updatedAt DateTime @updatedAt events OrderEvent[] }
model OrderEvent { id String @id @default(cuid()) orderId String order Order @relation(fields:[orderId], references:[id]) type String status OrderStatus? reason FailureReason? actorId String? note String? createdAt DateTime @default(now()) }
```
Note: `AWAITING_CUSTOMER` refines the spec's `FAILED(NOT_ANSWERING)` state: the driver is still at the door, waiting to call again.

- [ ] **Step 1:** Write `test/health.e2e-spec.ts`: `GET /health` → 200, `{status:'ok'}`.
- [ ] **Step 2:** `docker compose up -d`, then `npm run test:e2e`. Expected: FAIL (404).
- [ ] **Step 3:** Add the health controller, `config.ts` (reads env and throws on a missing `DATABASE_URL`/`JWT_SECRET`), `PrismaService` and the schema. Run `npx prisma migrate dev --name init`.
- [ ] **Step 4:** Write `seed.ts`: 1 admin (`+966500000001`, password `admin123`), 2 drivers (`+966500000002`, `+966500000003`, password `driver123`) and 5 CREATED orders. Wire it up via `"prisma": {"seed": "ts-node prisma/seed.ts"}` and run `npx prisma db seed`. Expected: no errors, 3 users and 5 orders.
- [ ] **Step 5:** `npm run test:e2e`. Expected: PASS.
- [ ] **Step 6:** Commit (if git is approved): `chore: scaffold api, schema, seed`.

---

### Task 2: Order state machine (pure)

**Files:** Create `src/orders/order-state.ts`; Test `src/orders/order-state.spec.ts`

**Interfaces:**
- Produces:
  - `type OrderAction = {type:'ASSIGN'} | {type:'PICK_UP'} | {type:'ARRIVE'} | {type:'DELIVER'} | {type:'FAIL', reason: FailureReason} | {type:'ADDRESS_FIXED'} | {type:'ADDRESS_TIMEOUT'}`
  - `nextStatus(current: OrderStatus, action: OrderAction): OrderStatus`, which throws `InvalidTransitionError` (`{from, action}`)

Transition table (exact):
| From | Action | To |
|---|---|---|
| CREATED, RESCHEDULED | ASSIGN | ASSIGNED |
| ASSIGNED | PICK_UP | PICKED_UP |
| PICKED_UP | ARRIVE | ARRIVED |
| ARRIVED, AWAITING_CUSTOMER | DELIVER | DELIVERED |
| ARRIVED | FAIL NOT_ANSWERING | AWAITING_CUSTOMER |
| AWAITING_CUSTOMER | FAIL NOT_ANSWERING | RESCHEDULED |
| ARRIVED, AWAITING_CUSTOMER | FAIL DAMAGED | RETURNED |
| ARRIVED, AWAITING_CUSTOMER | FAIL WRONG_ADDRESS | ADDRESS_PENDING |
| ARRIVED, AWAITING_CUSTOMER | FAIL REFUSED | CANCELLED |
| ADDRESS_PENDING | ADDRESS_FIXED | PICKED_UP |
| ADDRESS_PENDING | ADDRESS_TIMEOUT | RESCHEDULED |
Anything else throws an error. DELIVERED, RETURNED and CANCELLED are terminal.

- [ ] **Step 1:** Write `it.each` tests over every row of the table, plus `it.each` over terminal statuses × every action expecting `InvalidTransitionError`, plus `ARRIVE` from `ARRIVED` throwing (double tap).
- [ ] **Step 2:** `npm test -- order-state`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement as a lookup map keyed by `${from}:${actionKey}`, where `actionKey` is `FAIL_<reason>` for FAIL actions.
- [ ] **Step 4:** `npm test -- order-state`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): order state machine`.

---

### Task 3: Failure rules (pure)

**Files:** Create `src/orders/failure-rules.ts`; Test `src/orders/failure-rules.spec.ts`

**Interfaces:**
- Consumes: `nextStatus` (Task 2); `Template` (defined here, used by Task 4)
- Produces:
  - `type Template = 'ON_THE_WAY' | 'DELIVERED' | 'REMINDER_NOT_ANSWERING' | 'RESCHEDULE_LINK' | 'FIX_ADDRESS_LINK' | 'DAMAGED_REPLACEMENT' | 'REFUSED_CANCELLED'`
  - `type TimerName = 'CALL_PROMPT' | 'ADDRESS_TIMEOUT'`
  - `interface Effects { status: OrderStatus; notify: Template[]; schedule: {name: TimerName; delayMs: number}[]; cancelTimers: boolean; createReplacement: boolean }`
  - `effectsFor(current: OrderStatus, action: OrderAction, cfg: {callPromptDelayMs: number; addressFixWindowMs: number}): Effects`

Rules (exact):
| Action (resulting status) | notify | schedule | createReplacement |
|---|---|---|---|
| PICK_UP | ON_THE_WAY | – | no |
| DELIVER | DELIVERED | – | no |
| FAIL NOT_ANSWERING → AWAITING_CUSTOMER | REMINDER_NOT_ANSWERING | CALL_PROMPT after callPromptDelayMs | no |
| FAIL NOT_ANSWERING → RESCHEDULED | RESCHEDULE_LINK | – | no |
| FAIL DAMAGED | DAMAGED_REPLACEMENT | – | **yes** |
| FAIL WRONG_ADDRESS | FIX_ADDRESS_LINK | ADDRESS_TIMEOUT after addressFixWindowMs | no |
| FAIL REFUSED | REFUSED_CANCELLED | – | no |
| ADDRESS_TIMEOUT | RESCHEDULE_LINK | – | no |
| ASSIGN, ARRIVE, ADDRESS_FIXED | – | – | no |
`cancelTimers` is `true` for every action (any transition clears the order's pending timers before scheduling new ones).

- [ ] **Step 1:** Write one test per table row asserting the full `Effects` object (use `cfg = {callPromptDelayMs: 180000, addressFixWindowMs: 900000}` and assert `delayMs` of 180000 and 900000), plus a test that an invalid action propagates `InvalidTransitionError`.
- [ ] **Step 2:** `npm test -- failure-rules`. Expected: FAIL.
- [ ] **Step 3:** Implement `effectsFor`.
- [ ] **Step 4:** `npm test -- failure-rules`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): per-reason failure rules`.

---

### Task 4: Notifier (console + Twilio with SMS fallback)

**Files:** Create `src/notifier/notifier.ts`, `src/notifier/console.notifier.ts`, `src/notifier/twilio.notifier.ts`, `src/notifier/notifier.module.ts`; Test `src/notifier/twilio.notifier.spec.ts`, `src/notifier/notifier.spec.ts`

**Interfaces:**
- Consumes: `Template` (Task 3), `AppConfig` (Task 1)
- Produces:
  - `abstract class Notifier { abstract send(msg: {to: string; template: Template; params: {customerName: string; orderCode: string; link: string; driverName?: string}}): Promise<{channel: 'whatsapp'|'sms'|'console'}> }`
  - `render(template: Template, params): string` (English copy, one sentence per template, includes `link` where relevant; the builder writes the wording)
  - The `NotifierModule` provider picks `ConsoleNotifier` or `TwilioNotifier` from `cfg.notifier`.

- [ ] **Step 1:** Tests: `render('RESCHEDULE_LINK', …)` contains the link and the order code; `TwilioNotifier` with a mocked client: WhatsApp succeeds → `{channel:'whatsapp'}` with `to: 'whatsapp:+966…'`; WhatsApp throws → SMS called → `{channel:'sms'}`; both throw → rejects. `ConsoleNotifier` logs the rendered text and returns `{channel:'console'}`.
- [ ] **Step 2:** `npm test -- notifier`. Expected: FAIL.
- [ ] **Step 3:** Implement it. Twilio client injected via constructor for mocking (`twilio(sid, token).messages.create`).
- [ ] **Step 4:** `npm test -- notifier`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): notifier with whatsapp→sms fallback`.

---

### Task 5: OrdersService + timers

**Files:** Create `src/orders/orders.service.ts`, `src/jobs/timers.queue.ts`, `src/jobs/timers.processor.ts`, `src/jobs/jobs.module.ts`, `src/orders/orders.module.ts`; Test `src/orders/orders.service.spec.ts`, `src/jobs/timers.processor.spec.ts`

**Interfaces:**
- Consumes: `effectsFor` (Task 3), `Notifier` (Task 4), `PrismaService` (Task 1)
- Produces:
  - `OrdersService.apply(orderId: string, action: OrderAction, actor: {id: string; role: Role} | null, note?: string): Promise<Order>`
  - `OrdersService.create(dto): Promise<Order>`, `assign(orderId, driverId, actor)`, `timeline(orderId): Promise<OrderEvent[]>`
  - `TimersQueue.schedule(orderId: string, name: TimerName, delayMs: number)`, `TimersQueue.cancelAll(orderId: string)`; queue `order-timers`, jobId `${orderId}:${name}`
  - `OrdersService` emits through an injected `OrderEventsPublisher` interface `{orderUpdated(order: Order): void; callPrompt(driverId: string, order: Order): void}` (implemented in Task 7; use a no-op stub until then)

`apply` order of work: (1) in a `$transaction`, read the order, compute `effectsFor`, update `status`/`failureReason`/`addressDeadline`, insert an `OrderEvent {type: action.type, status, reason, actorId, note}`, and, if `createReplacement`, insert a new CREATED order with `parentOrderId`, a copied customer and address, and a new code and token; (2) after commit, `cancelAll` when `cancelTimers` is set, then `schedule` each timer; (3) send each notification. On a notifier error, insert an `OrderEvent {type:'NOTIFY_FAILED', note: template}` and do not throw; (4) `publisher.orderUpdated`.
Processor: `CALL_PROMPT` → reload the order; only if status is `AWAITING_CUSTOMER`, insert a `CALL_PROMPT` event and call `publisher.callPrompt`. `ADDRESS_TIMEOUT` → only if status is `ADDRESS_PENDING`, call `apply(id, {type:'ADDRESS_TIMEOUT'}, null)`.

- [ ] **Step 1:** Service tests against the real test DB (`DATABASE_URL` pointing at `delivery_test`, truncated in `beforeEach`), with mocked `TimersQueue`, `Notifier` and publisher:
  - FAIL NOT_ANSWERING from ARRIVED → status AWAITING_CUSTOMER, 1 event, `schedule(id,'CALL_PROMPT',180000)`, notifier called with REMINDER_NOT_ANSWERING
  - FAIL DAMAGED → RETURNED and a second order exists with `parentOrderId === id` and status CREATED
  - notifier rejects → status still changed, a `NOTIFY_FAILED` event exists, `apply` resolves
  - invalid action → rejects with `InvalidTransitionError`, no event written
- [ ] **Step 2:** Processor tests: CALL_PROMPT on an order now DELIVERED → `callPrompt` not called; ADDRESS_TIMEOUT on an order now PICKED_UP → `apply` not called; on ADDRESS_PENDING → `apply` called with ADDRESS_TIMEOUT.
- [ ] **Step 3:** `npm test -- orders.service timers.processor`. Expected: FAIL.
- [ ] **Step 4:** Implement it (`@nestjs/bullmq`; `removeOnComplete: true`).
- [ ] **Step 5:** Run again. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(api): orders service with timers and timeline`.

---

### Task 6: Auth + admin/driver REST

**Files:** Create `src/auth/*` (controller, service, `jwt.strategy.ts`, `roles.guard.ts`, `roles.decorator.ts`), `src/orders/orders.controller.ts`, `src/orders/dto.ts`, `src/common/http-exception.filter.ts`; Test `test/orders.e2e-spec.ts`

**Interfaces:**
- Consumes: `OrdersService` (Task 5)
- Produces the HTTP API:
  - `POST /auth/login {phone, password}` → `{accessToken, user:{id,name,role}}` (bcrypt, 12h JWT)
  - ADMIN: `POST /orders {customerName, customerPhone, address, lat?, lng?}` → Order; `POST /orders/:id/assign {driverId}`; `GET /orders?status=` → Order[]; `GET /orders/:id/timeline` → OrderEvent[]
  - DRIVER (own orders only): `GET /driver/orders` → today's non-terminal orders; `POST /orders/:id/pickup`, `/arrive`, `/deliver`, `/fail {reason: FailureReason, note?}`
  - Errors: `InvalidTransitionError` → 409 `{error:'INVALID_TRANSITION', currentStatus}`; driver acting on another driver's order → 403; bad phone → 400

- [ ] **Step 1:** E2E tests: login wrong password → 401; driver calling `POST /orders` → 403; full happy path admin create → assign → driver pickup → arrive → deliver = 200 each, final status DELIVERED; `arrive` twice → second is 409 with `currentStatus:'ARRIVED'`; driver B calling `pickup` on driver A's order → 403; `customerPhone:'0500000000'` → 400.
- [ ] **Step 2:** `npm run test:e2e -- orders`. Expected: FAIL.
- [ ] **Step 3:** Implement it.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): auth and order endpoints`.

---

### Task 7: Public tracking, realtime gateway, failure report

**Files:** Create `src/tracking/tracking.controller.ts`, `src/realtime/events.gateway.ts`, `src/reports/reports.controller.ts`; Test `test/tracking.e2e-spec.ts`, `test/reports.e2e-spec.ts`

**Interfaces:**
- Consumes: `OrdersService`, `OrderEventsPublisher` (Task 5)
- Produces:
  - Public (no auth): `GET /t/:token` → `{code, customerName, status, address, scheduledFor, addressDeadline, timeline:[{type,status,createdAt}]}` (no phone numbers, no driver id); `POST /t/:token/reschedule {slot: ISO string}` (only when RESCHEDULED; slot must be in the future and within 7 days) → sets `scheduledFor` + `RESCHEDULE_REQUESTED` event; `POST /t/:token/address {address, lat, lng}` (only when ADDRESS_PENDING and `now < addressDeadline`, else 409) → updates the address, then `apply(ADDRESS_FIXED)`
  - `EventsGateway implements OrderEventsPublisher`: Socket.IO namespace `/live`, JWT in the handshake `auth.token`; rooms `admin` and `driver:<id>`; events `order.updated` (to admin + the assigned driver) and `driver.callPrompt` (to `driver:<id>`)
  - ADMIN `GET /reports/failures?from&to` → `{byReason: {reason, count}[], byDriver: {driverId, driverName, count}[]}` counted from FAIL events

- [ ] **Step 1:** Tests: unknown token → 404; the token response has no `customerPhone` key; reschedule when status is DELIVERED → 409; slot in the past → 400; address fix after the deadline (set `addressDeadline` in the past) → 409; valid fix → status PICKED_UP; report after seeding 2 DAMAGED + 1 REFUSED → `byReason` has those counts; gateway: a socket.io-client connecting as driver receives `driver.callPrompt` when the publisher is called for that driver, and a second driver does not.
- [ ] **Step 2:** `npm run test:e2e -- tracking reports`. Expected: FAIL.
- [ ] **Step 3:** Implement it, then swap the no-op publisher from Task 5 for `EventsGateway`.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Manual demo check: with `.env` set to `CALL_PROMPT_DELAY_MS=10000`, `npm run start:dev`, then use curl to log in as a driver and run pickup → arrive → fail NOT_ANSWERING. The console shows the ON_THE_WAY and REMINDER messages, and about 10 s later a `CALL_PROMPT` event appears in `GET /orders/:id/timeline`.
- [ ] **Step 6:** Full suite: `npm test && npm run test:e2e`. Expected: all PASS.
- [ ] **Step 7:** Commit: `feat(api): tracking links, live events, failure report`.
