# new-project — Delivery Follow-up Automation

## Approach
Full-stack portfolio project (goal: get hired as a full-stack dev). It automates last-mile delivery follow-up: the customer gets WhatsApp/SMS updates, and the driver app records "Did the customer take it?". Each failure reason triggers its own automated recovery (reminder + call prompt after 3 min, reschedule, return/replace, fix address within 15 min). An admin dashboard shows live deliveries and a failure report.
Full design: `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`

## Stack & Key Commands
- Backend: NestJS (TypeScript) + PostgreSQL (Prisma) + BullMQ/Redis for timers + Twilio (WhatsApp→SMS, console adapter in dev)
- Web: Next.js — `/admin` dashboard, `/t/:token` customer page (no login)
- Mobile: Flutter driver app (Arabic + English, RTL)
- Infra: `docker compose up -d` (root) → Postgres :5432 (db `delivery` + `delivery_test`), Redis :6379
- API (in `apps/api`): install `npm install`; run `npm run start:dev`; unit `npm test`; e2e `npm run test:e2e` (needs Docker; first `npm run test:db:prepare`); seed `npx prisma db seed`; migrate `npx prisma migrate dev`
- Web (in `apps/web`, Next 16, port 3001): `npm run dev`; tests `npm test` (Vitest); `npm run typecheck`; `npm run build`. API URL from `NEXT_PUBLIC_API_URL` (`.env.local`).
- Full stack in Docker: `docker compose --profile full up --build` (api :3000 + web :3001, demo timers 10 s / 2 min). Plain `docker compose up -d` = DB + Redis only.
- Driver app (`apps/driver`): `flutter run --dart-define=API_URL=http://10.0.2.2:3000`; `flutter analyze`; `flutter test`.
- Seed logins: admin `+966500000001`/`admin123`, drivers `+966500000002|3`/`driver123`

## Gotchas
- Node/Flutter may not be on PATH in an old shell: refresh `$env:Path` from Machine+User. Flutter lives at `C:\src\flutter`.
- Stay on Nest 10 add-ons (@nestjs/config@3, jwt@10, bullmq@10, websockets@10); latest require Nest 11.
- npm 11 blocks install scripts; Prisma approved via `npm install-scripts approve prisma @prisma/client @prisma/engines`.
- BullMQ job ids can't contain `:` → timers use `${orderId}-${name}`.
- `apps/api/tsconfig.json` needs `esModuleInterop: true` — without it `import request from 'supertest'` type-checks but is undefined at runtime.
- Docker Desktop must be opened manually after boot before `docker compose up -d`.
- Web: TypeScript pinned to 5.x (npm latest is 7, the native port); Vitest 5 needs `@types/node` ≥22 (using 24).
- Web: status wording has two audiences — `statusLabel(s)` = customer voice, `statusLabel(s, 'ops')` = dashboard voice.
- API `tsconfig.build.json` must keep `rootDir: src` + `incremental: false`, else output lands in `dist/src/` (Docker `node dist/main` crashes) or nothing is emitted. Deleting `dist` kills a running `start:dev` — restart it.
- Driver app in a browser: `flutter build web --dart-define=API_URL=http://localhost:3000`, serve `apps/driver/build/web` (e.g. `python -m http.server 8080`).
- Bash heredocs on this machine choke on very long multi-file commands — write big files with the Write tool.

## Key Paths
- `apps/api` (NestJS), `apps/web` (Next.js), `apps/driver` (Flutter), `docker-compose.yml` — planned monorepo
- `docs/superpowers/specs/` — design docs; `docs/superpowers/plans/` — implementation plans
- `.superpowers/sdd/backend-core/progress.md` — task ledger + rulings for Plan 1 (check before re-doing tasks)
- `.cc-sessions/` — session logs; `notes/meetings/` — meeting notes

## Conventions
- Must demo for free: Twilio sandbox or console notifier; OpenStreetMap for maps.
- Timer durations (3 min / 15 min) come from config, shortened for demos.
- Resuming after a restart: `claude --continue` in the project root restores the chat; otherwise a fresh `claude` rebuilds context from this file + latest `.cc-sessions/` log + the ledger.

## Decisions
- 2026-11-14: Stack = own backend (NestJS+Postgres+BullMQ) over Supabase/Firebase, for the strongest full-stack signal.
- 2026-11-14: Customer side is WhatsApp/SMS + web links, not a customer app.
- 2026-11-14: Failure handling depends on reason (not answering / damaged / wrong address / refused).

## Pending
- [x] Plan 1 (backend core): `docs/superpowers/plans/2026-11-14-backend-core.md`
- [x] Execute Plan 1 — 2026-11-14: Docker up, migrated (`init`), seeded; unit 81/81 + e2e 22/22 pass
- [x] Plans 2–4 written: `docs/superpowers/plans/2026-11-14-{customer-web,driver-app,admin-and-ship}.md`
- [x] Plan 2 customer page + Plan 4 admin dashboard, Docker, README, CI (web 44/44 tests)
- [x] Plan 3 Flutter driver app (33 tests) + final review fixes (api 81+25, web 48); Docker full stack verified
- [ ] Android Studio install — blocked on user accepting the Android SDK license (winget needs `--accept-package-agreements`)
- [ ] Demo GIF for README; optional: align driver-app colours with web brand (ink #14294A + yellow #F2B705)
- [ ] Deferred minors: live refresh() can overwrite a newer socket update; failed assign keeps same driver selected
- [ ] Decide: `git init` + commits? (not a repo yet)
