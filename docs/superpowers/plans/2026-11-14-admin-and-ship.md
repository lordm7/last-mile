# Admin Dashboard + Ship Implementation Plan (Plan 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin dashboard in `apps/web/admin` (login, create + assign orders, live list over WebSocket, order timeline, failure report chart), plus Dockerfiles so `docker compose up` runs the whole stack, a README with architecture diagram + demo script, and GitHub Actions CI.

**Architecture:** Reuses Plan 2's `apps/web` lib. Admin token stored in localStorage; `useLiveOrders` hook connects `socket.io-client` to `{API}/live` and merges `order.updated` into state. Failure report is a dependency-free SVG/CSS bar chart.

**Tech Stack:** Next.js, socket.io-client, Vitest; Docker multi-stage builds; GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-14-delivery-followup-design.md`

## Global Constraints
- Endpoints (existing, admin JWT): `POST /orders {customerName, customerPhone(E.164), address, lat?, lng?}`, `POST /orders/:id/assign {driverId}`, `GET /orders?status=`, `GET /drivers`, `GET /orders/:id/timeline`, `GET /reports/failures?from&to` → `{byReason:[{reason,count}], byDriver:[{driverId,driverName,count}]}`.
- `docker compose up` on a clean machine brings up postgres, redis, api (migrate + seed on start), web.
- CI: api unit + e2e (service containers), web tests + build, driver analyze + test.

## Review Focus
- Admin token expired → redirect to login (test Task 1).
- Socket drops → "offline" indicator and refetch on reconnect (test Task 2).
- Create form invalid phone → API 400 message shown inline (test Task 2).
- Report with zero failures → empty-state text, no broken chart (test Task 3).
- Assign only allowed for CREATED/RESCHEDULED → button hidden otherwise (test Task 2).

---

### Task 1: Admin auth + shell
**Files:** `src/lib/session.ts`, `src/app/admin/layout.tsx`, `src/app/admin/login/page.tsx`, `src/components/admin/AdminGuard.tsx`; Test `src/lib/session.test.ts`
**Produces:** `getToken()/setToken()/clearToken()`, `adminFetch<T>(path, init)` → clears token + redirects to `/admin/login` on 401.

### Task 2: Orders board (live) + create/assign + timeline
**Files:** `src/lib/live.ts` (`useLiveOrders(token)` → `{orders, online, refresh}`, `mergeOrder(list, order)`), `src/app/admin/page.tsx`, `src/components/admin/{OrdersTable,CreateOrderForm,AssignControl,OrderTimeline}.tsx`; Tests `src/lib/live.test.ts`, `src/components/admin/CreateOrderForm.test.tsx`
- [ ] Tests: `mergeOrder` replaces by id / prepends new; create form shows API 400 message; assign hidden for non-assignable statuses.

### Task 3: Failure report
**Files:** `src/app/admin/reports/page.tsx`, `src/components/admin/BarChart.tsx`; Test `BarChart.test.tsx` (bars scale to max; empty state).

### Task 4: Docker, README, CI
**Files:** `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.yml` (add api/web services), `README.md`, `.github/workflows/ci.yml`, `docs/architecture.md`
- [ ] `docker compose up -d --build` → `curl :3000/health` ok, `:3001/admin/login` 200.
