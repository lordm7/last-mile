# Customer Tracking Page Implementation Plan (Plan 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A no-login Next.js page at `/t/:token` showing the live order timeline, with reschedule (pick a slot) and fix-address (form + map pin) actions.

**Architecture:** New Next.js App Router app in `apps/web` (port 3001). The page is a client component that polls `GET {API}/t/:token` every 10 s. Pure helpers (status labels, slot generation, API client) live in `src/lib` and are unit-tested with Vitest; components are tested with Testing Library. Map uses Leaflet + OpenStreetMap tiles, loaded client-only.

**Tech Stack:** Next.js 15 (App Router, TypeScript), React 19, Vitest + @testing-library/react + jsdom, leaflet + react-leaflet.

**Spec:** `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`

## Global Constraints
- Free to demo: OpenStreetMap tiles only, no paid keys.
- API base from `NEXT_PUBLIC_API_URL` (default `http://localhost:3000`); web runs on port 3001 (matches API `PUBLIC_WEB_URL`).
- Customer page needs no login; the token in the URL is the only credential.
- API contract (existing): `GET /t/:token` → `{code, customerName, status, failureReason, address, lat, lng, scheduledFor, addressDeadline, timeline:[{type,status,reason,createdAt}]}`; `POST /t/:token/reschedule {slot: ISO}` (only in RESCHEDULED, slot within next 7 days); `POST /t/:token/address {address, lat, lng}` (only ADDRESS_PENDING before deadline). Errors: `{message}` with 400/404/409.

## Review Focus
- Unknown/expired token → friendly "link not found" screen, not a crash (test in Task 2).
- Address deadline passes while the page is open → form hides, shows "window closed" (test in Task 3).
- API 409 on submit (state changed meanwhile) → message shown and data refetched (test in Task 3).
- API unreachable → error banner, polling continues (test in Task 2).
- Slot list never offers past times (test in Task 1).

---

### Task 1: Scaffold `apps/web` + lib helpers

**Files:**
- Create: `apps/web/package.json`, `tsconfig.json`, `next.config.mjs`, `vitest.config.mts`, `vitest.setup.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`
- Create: `apps/web/src/lib/api.ts`, `src/lib/status.ts`, `src/lib/slots.ts`
- Test: `apps/web/src/lib/status.test.ts`, `src/lib/slots.test.ts`, `src/lib/api.test.ts`

**Interfaces:**
- Produces:
  - `API_URL: string`
  - `class ApiError extends Error { status: number }`
  - `apiFetch<T>(path: string, init?: RequestInit & { token?: string }): Promise<T>` — JSON in/out, throws `ApiError(message from body, status)`.
  - `type Tracking` (shape above), `getTracking(token)`, `reschedule(token, slotIso)`, `fixAddress(token, {address,lat,lng})`
  - `statusLabel(status: string): string`, `reasonLabel(reason: string|null): string`, `statusTone(status): 'ok'|'warn'|'bad'|'info'`
  - `nextSlots(now: Date, days = 3): {iso: string; label: string}[]` — 2-hour slots 09:00–21:00 local, starting ≥1 h after `now`, within the next `days` days.

- [ ] Step 1: `npm create`-free manual scaffold (package.json with scripts `dev: next dev -p 3001`, `build`, `start: next start -p 3001`, `test: vitest run`, `lint: next lint`).
- [ ] Step 2: Failing tests: `statusLabel('AWAITING_CUSTOMER') === 'Waiting for you'`; every OrderStatus has a non-empty label; `nextSlots(new Date('2026-11-14T20:30:00'))[0]` starts the next day 09:00; all slots > now+1h; `apiFetch` throws `ApiError` with `status 409` and body message on 409 (fetch mocked).
- [ ] Step 3: Implement helpers. Step 4: `npm test` → PASS.

### Task 2: `/t/[token]` page — timeline + polling

**Files:** Create `src/app/t/[token]/page.tsx`, `src/components/TrackingView.tsx`, `src/components/Timeline.tsx`; Test `src/components/TrackingView.test.tsx`

**Interfaces:** Consumes Task 1 lib. Produces `<TrackingView token={string} />` (client) — loads, polls every 10 s, renders header (code, status badge, address, scheduled time), `<Timeline events>`, and the action panel for the current status (Task 3).

- [ ] Tests: renders status + timeline entries from mocked fetch; 404 → "link not found" text; network error → banner "Can't reach the server" while keeping last data.
- [ ] Implement; `npm test` PASS.

### Task 3: Reschedule + fix-address actions

**Files:** Create `src/components/RescheduleForm.tsx`, `src/components/AddressForm.tsx`, `src/components/MapPicker.tsx` (react-leaflet, `dynamic(..., {ssr:false})`); Test `src/components/RescheduleForm.test.tsx`, `src/components/AddressForm.test.tsx`

**Interfaces:** `<RescheduleForm token onDone() />` shows `nextSlots(new Date())` as radio buttons → `reschedule()`. `<AddressForm token deadline initial={lat,lng,address} onDone() />` with countdown; MapPicker `({lat,lng,onChange})`, default centre Riyadh 24.7136, 46.6753.

- [ ] Tests: choosing a slot posts its ISO and calls onDone; 409 shows the API message; AddressForm past deadline shows "window closed" and no submit; submit posts address+coords.
- [ ] Implement; `npm test` + `npm run build` PASS.
