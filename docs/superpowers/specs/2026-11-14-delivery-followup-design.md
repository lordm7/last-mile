# Design: Delivery Follow-up Automation (portfolio project)

## Context
Portfolio project to get hired as a **full-stack developer**. Problem it solves: failed last-mile deliveries cost couriers money; follow-up is manual. The system automates customer updates and the follow-up after a failed delivery attempt, per failure reason, and gives operations a live view of where deliveries fail.
Interview pitch: "Each failure reason triggers its own automated recovery flow, and the dashboard shows where and why deliveries fail."
Location: `C:\Users\mohap\Desktop\new-project` (empty; memory scaffold only).

## Goals / Non-goals / Anti-goals
- Goals: a full flow that works end to end and can be demoed in under 2 minutes; clean, tested backend; polished driver app; clear README with architecture diagram + demo GIF; runs with one `docker compose up`.
- Non-goals: real payments, route optimisation, multi-tenant stores, production scale, app-store release.
- Anti-goals: a large half-finished system; parts that only work with paid services (everything must demo on the Twilio sandbox or a console fallback).

## Approaches considered
1. **Own backend (CHOSEN):** NestJS + PostgreSQL + BullMQ/Redis + Next.js + Flutter. Strongest full-stack signal.
2. Supabase backend: faster, but less backend code to show.
3. All Flutter + Firebase: fastest, but reads as mobile-only.

## Architecture
```
Flutter driver app --REST+WebSocket--> NestJS API --- PostgreSQL (Prisma)
                                          |
                                     BullMQ (Redis): delayed jobs (timers)
                                          |
                                     Notifier: Twilio WhatsApp -> SMS fallback (console in dev)
Next.js web: /admin (dashboard)   /t/:token (customer page, no login)
```
Monorepo: `apps/api` (NestJS), `apps/web` (Next.js), `apps/driver` (Flutter), `docker-compose.yml`, `docs/`.

## Order lifecycle (state machine, in the API)
`CREATED → ASSIGNED → PICKED_UP → ARRIVED → DELIVERED`
`ARRIVED → FAILED(reason) → {RESCHEDULED | RETURNED | CANCELLED | ADDRESS_PENDING → ASSIGNED}`
Every transition is written to an `order_events` timeline (who, when, reason, note).

## Rules per failure reason (user decided "depends on reason"; numbers are my proposals)
| Reason | Automation |
|---|---|
| Customer not answering | Send a WhatsApp reminder to the customer now; push "call the customer" to the driver after **3 min** (delayed job); if the driver then marks it failed again → RESCHEDULED, and the customer gets a reschedule link |
| Damaged | RETURNED to the seller, a replacement order is created automatically, the customer is notified immediately |
| Wrong address | The customer gets a fix-address link; if fixed within **15 min** → the driver gets the new location; otherwise → RESCHEDULED |
| Customer refused | CANCELLED + RETURNED, the customer is notified |
The timers are BullMQ delayed jobs, cancelled if the state changes first. The 3/15-minute values come from config.

## Parts
- **Driver app (Flutter):** login; list of today's orders; order detail with a call button and a map link; buttons for Picked up / Arrived / "Did the customer take it?" Yes / No + reason + note; push or in-app prompt for "call customer now"; Arabic + English (RTL).
- **Customer page (Next.js, link token, no login):** live timeline; reschedule (pick a slot); fix address (form + map pin).
- **Admin dashboard (Next.js):** create and assign orders; live delivery list (WebSocket); failure report by reason and by driver (chart); order timeline view.
- **Backend (NestJS):** auth (JWT, roles admin/driver); orders module + state machine; jobs module (BullMQ); notifier module (Twilio adapter + console adapter); WebSocket gateway; seed script with demo data.

## Build order (each step ends demoable)
1. Monorepo + docker-compose (Postgres, Redis) + NestJS skeleton + Prisma schema + seed.
2. State machine + timeline + unit tests for every transition/rule.
3. Jobs + notifier (console adapter first, then Twilio sandbox).
4. Customer page (timeline, reschedule, fix address).
5. Flutter driver app.
6. Admin dashboard + live updates + failure report.
7. README, architecture diagram, demo GIF, CI (lint + tests via GitHub Actions).

## Left to the builder
UI styling details, exact DB columns, test framework defaults (Jest for API), map provider (OpenStreetMap to stay free).

## Verification
- API: `npm test` in `apps/api` covers every state transition and every failure rule (fake timers for the 3/15-minute jobs).
- E2E demo script: seed → assign → driver marks picked up (console shows the WhatsApp message) → arrived → No/"not answering" → the reminder is logged and the driver prompt fires after 3 min (set to 10 s in demo config) → no answer again → RESCHEDULED → open the customer link and choose a slot → the dashboard updates live.
- `docker compose up` on a clean machine brings up the API + web; the Flutter app runs against it on an emulator.

## After approval
Save this design to `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`, update the project `CLAUDE.md` (approach, stack, key paths), then write the implementation plan (superpowers:writing-plans).
