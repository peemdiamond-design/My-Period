# Admin Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin mode for FanFlow: usage/health overview, announcements, feedback inbox, queued support actions, quota alerts — without admins ever reading couples' content.

**Architecture:** Custom claim `admin` gates a lazy `/admin` route and new rules paths. Server work runs in GitHub Actions (keyless WIF) as two scripts: `admin-stats.ts` (counts, health, alerts) and `admin-support.ts` (queued requests, claim grant). Client writes only `config/app`, `feedback`, `adminRequests`, `adminLog`, and the user's own `lastSeenDay`/`appBuild`.

**Tech Stack:** React 18 + Vite + TS + Tailwind, Firebase 10 web SDK, firebase-admin 13, vitest, @firebase/rules-unit-testing, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-01-admin-mode-design.md`

## Global Constraints

- Spark plan only; no Cloud Functions. Never create a service-account JSON key.
- Admin gains no read on `users/**`, `couples/**`, `invites/**`.
- Every support action and every config change writes one `adminLog` doc.
- Stats use `count()` aggregations only (no full collection reads of content).
- UI copy in Thai; follow existing primitives (`Card`, `Button`, `Chip`, `Sheet`, `PageHeader`, `inputCls`).
- Day keys are Asia/Bangkok `YYYY-MM-DD`.
- Feedback text ≤ 1000 chars; kinds `bug | idea`.
- Quota limits: reads 50000, writes 20000, deletes 20000 per day; alert at ≥ 70 %. Notifier lag alert > 60 min.
- Request results holding emails are deleted after 7 days.

## Review Focus

1. A non-admin crafting `adminRequests`/`config/app`/`adminLog` writes → must fail (rules tests, Task 1).
2. An admin reading `users/X/private/cycle` or `couples/c1/complaints/*` → must fail (rules tests, Task 1).
3. `deleteUser` with a mistyped confirmation → refused, nothing deleted (`validateRequest`, Task 2).
4. `config/app` missing or malformed → app renders normally, no banner, no reload loop (`parseConfig`, `needsReload`, Task 2).
5. A queued request whose author lost the claim → job marks it `refused`, does nothing (`admin-support.ts`, Task 7).

---

### Task 1: Rules for admin paths
**Files:** Modify `firestore.rules`; Test `tests/rules/admin.test.ts`
- [ ] Tests (env with `authenticatedContext('ADM', { admin: true })`): config readable by anon, writable by admin only; feedback create by user with own uid/text≤1000/kind ok, read by user fails, read+status update by admin ok; adminRequests create by admin with `by==me,status=='queued'` ok, by user fails, update by admin fails; adminLog create by admin `by==me` ok, update/delete fail, user read fails; `admin/stats` read admin ok, write admin fails; **admin denied** `users/A`, `users/A/private/cycle`, `couples/c1`, `couples/c1/complaints/past`, `invites/GOOD22` list.
- [ ] Add `isAdmin()` and the five match blocks. Run `npm run test:rules` in CI (Java not local).
- [ ] Commit.

### Task 2: Pure admin model
**Files:** Create `src/features/admin/model.ts`, Test `src/features/admin/model.test.ts`
**Produces:** `type AppConfig = { banner: {text:string; tone:'info'|'warn'; until:number|null}|null; maintenance: {on:boolean; message:string}; minBuild: number }`; `parseConfig(d: unknown): AppConfig`; `bannerActive(c, now): boolean`; `needsReload(minBuild:number, build:number): boolean` (true only when minBuild > build > 0); `bangkokDay(ms:number): string`; `type AdminAction = 'lookup'|'unpair'|'clearInvite'|'disable'|'enable'|'deleteUser'|'grantAdmin'|'revokeAdmin'`; `type AdminRequest = { action: AdminAction; target: string; confirm?: string; by: string; status: 'queued'|'done'|'failed'|'refused'; createdAt: number; result?: Record<string, unknown>; doneAt?: number }`; `validateRequest(r): string|null` (email shape for email actions, non-empty couple id for unpair, `deleteUser` needs `confirm === target`); `quotaAlerts(u:{reads:number;writes:number;deletes:number}): string[]` (≥70 %); `LIMITS`.
- [ ] Tests incl. Review Focus 3 and 4. Implement. Commit.

### Task 3: Build number, last-seen ping
**Files:** Modify `vite.config.ts` (`define: { __APP_BUILD__: Date.now() }`), create `src/vite-env-build.d.ts`, `src/features/admin/useLastSeen.ts` (+ test); mount in `App.tsx` Gate.
- [ ] `useLastSeen(uid)`: once per Bangkok day (localStorage `ff_seen` guard) `updateDoc(users/uid, {lastSeenDay, appBuild})`; errors swallowed. Test: writes once per day key. Commit.

### Task 4: App config consumer
**Files:** Create `src/features/admin/configRepo.ts` (`fetchConfig(): Promise<AppConfig>` one `getDoc`, `saveConfig(c, by)` + adminLog), `src/features/admin/AppStatus.tsx` (banner, maintenance screen unless admin, reload when `needsReload`); mount in `App.tsx` (signed-in and signed-out).
- [ ] Test `AppStatus` renders banner, maintenance blocks non-admin, admin passes. Commit.

### Task 5: Feedback
**Files:** Create `src/features/admin/feedbackRepo.ts`, `src/features/admin/FeedbackSheet.tsx`; Modify `MePage.tsx` (row "แจ้งปัญหา / เสนอไอเดีย").
- [ ] Test sheet trims, refuses empty / >1000, sends kind+appBuild. Commit.

### Task 6: Admin page
**Files:** Create `src/features/admin/useIsAdmin.ts` (`getIdTokenResult` claim), `src/features/admin/AdminPage.tsx` + tab files `OverviewTab.tsx`, `AnnounceTab.tsx`, `FeedbackTab.tsx`, `SupportTab.tsx`, `SystemTab.tsx`, `adminRepo.ts`; Modify `App.tsx` (lazy route `admin`), `MePage.tsx` (row for admins).
- [ ] Support tab: form → `adminRequests`, live list, link to `admin-support.yml` with "กด Run workflow". Test: non-admin sees "ไม่มีสิทธิ์"; queue validates via `validateRequest`. Commit.

### Task 7: Support job + workflows
**Files:** Create `scripts/admin-support.ts`, `scripts/adminShared.ts` (init admin SDK, `log()`), `.github/workflows/admin-support.yml` (manual + `*/15`), `.github/workflows/admin-grant.yml` (inputs email, mode).
- [ ] Re-check requester claim; run action; write status/result/doneAt + adminLog; prune results > 7 days; `--grant/--revoke <email>` mode. `deleteUser`: `recursiveDelete(users/uid)`, own busy + cycleShare in their couples, pending invite, Auth user. Commit.

### Task 8: Stats + health job
**Files:** Create `scripts/admin-stats.ts`, `.github/workflows/admin-stats.yml` (hourly + manual, `actions: read`).
- [ ] Count queries → `admin/stats` + `admin/stats/days/{day}`; health: notifier lag, Monitoring usage (graceful when 403), GitHub run failures; `quotaAlerts` → FCM push to admins' devices once/day (state in `admin/health.alertedDay`). Commit.

### Task 9: Privacy page + indexes
**Files:** Modify `src/features/privacy/PrivacyPage.tsx`, `firestore.indexes.json` (as count queries require).
- [ ] Commit.

### Task 10: Verify and PR
- [ ] `npx tsc -p tsconfig.json --noEmit`, `npm test`, `npm run build`, browser check of `/admin` with demo harness; push branch; open PR; deploy rules only after owner says yes.
