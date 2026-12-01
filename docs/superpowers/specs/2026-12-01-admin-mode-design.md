# FanFlow admin mode — design

Date: 2026-12-01 · Status: draft for approval · Phases 1–3 in one design, built in that order.

## Why

The owner runs FanFlow for real users (TU couples) on the free Spark plan. Today there is no way to see how
many people use it, to tell them anything, to hear from them, to fix a stuck account, or to notice the free
quota running out — all of that means opening the Firebase console by hand.

## Goals

1. See usage and health at a glance (users, couples, active users, feature use, quota, notifier).
2. Talk to users: a banner, maintenance mode, forcing stale PWAs to reload.
3. Hear from users: an in-app bug/idea box.
4. Help users: look someone up and run support actions (unpair, disable, PDPA delete) with an audit trail.
5. Get warned before the free quota runs out.

## Non-goals

- A raw data browser or editor — the Firebase console already is one.
- Reading anyone's private content.
- Blaze / Cloud Functions (owner chose to stay on Spark; server work runs in GitHub Actions).
- Multiple admin roles. One role: `admin`.

## Anti-goals (a failure even if it works)

- **An admin can read a couple's content**: cycle data, complaints, replies, agreements, thanks, busy titles,
  appointments, timetable. Rules must keep denying this and the rules tests must prove it.
- A support action with no audit record.
- A support action that anyone other than an admin can trigger.
- Counting that costs more reads than the features it measures.

## Constraints

- Spark plan: no Cloud Functions; 50k reads / 20k writes / 20k deletes per day.
- Server code runs in GitHub Actions with keyless Workload Identity (pool trusts this repo on `refs/heads/main`
  only) as `firebase-adminsdk-fbsvc`. Never create a JSON key.
- GitHub `schedule` is unreliable (the 10-min Notify cron first fired ~12 h after it was added). Anything
  interactive must not depend on it.
- GitHub can't prefill `workflow_dispatch` inputs from a URL.
- Rules + indexes are deployed with the Firebase MCP before merging.

## Approaches considered

| | How admin actions run | Trade-off |
|---|---|---|
| A | Blaze + callable Cloud Functions | Instant, standard; needs a card on file. **Rejected by owner.** |
| **B (picked)** | Admin page queues a request doc; owner presses **Run workflow** on one generic GitHub workflow (web or GitHub app), which processes the queue | Free; ~1 min per batch; one extra tap |
| C | fanflow-worker on 101-server | Instant; needs a new SA key + server hardening first |

Within B, admin identity is a Firebase Auth **custom claim** `admin: true` (checked in rules as
`request.auth.token.admin == true`, no extra document read), set by a `workflow_dispatch` job.

## Design

### Identity
- `admin-grant.yml` (`workflow_dispatch`, no inputs): grants the claim to every email in the `ADMIN_EMAILS` repo
  secret and writes `adminLog`. The repo is **public**, so emails never go in inputs or logs; later grants and
  revokes are support actions from `/admin`. Only people with write access to the repo can run it.
- Jobs never print emails, uids or counts to the (public) Actions log.
- Client reads the claim from `getIdTokenResult()`; the Me page shows an "แอดมิน" row only for admins;
  `/admin` is lazy-loaded (not in the normal bundle) and also checks the claim.

### Data (all new)
| Path | Who reads | Who writes | Notes |
|---|---|---|---|
| `config/app` | everyone (even signed out) | admin | `{ banner?: {text, tone, until}, maintenance?: {on, message}, minBuild?: number, flags?: {} }` |
| `feedback/{id}` | admin | create: any signed-in user (own uid, text ≤ 1000, kind bug/idea); update: admin (`status` only) | |
| `adminRequests/{id}` | admin | create: admin (`by == me`, `status == 'queued'`); update/delete: never from client | job writes `status`, `result`, `doneAt` |
| `adminLog/{id}` | admin | create: admin (`by == me`), never update/delete | job also writes (Admin SDK) |
| `admin/stats`, `admin/stats/days/{date}`, `admin/health` | admin | job only | |
| `users/{uid}` + `lastSeenDay`, `appBuild` | (unchanged: owner only) | owner, max once a day | feeds active-user counts |

Admins gain **no** read on `users/**`, `couples/**`, `invites/**`.

### Phase 1 — overview, announcements, feedback
- **Stats job** `scripts/admin-stats.ts`, workflow `admin-stats.yml` (hourly schedule + manual). Uses
  `count()` aggregations only: users, active couples, ended couples, signups by day, DAU/WAU/MAU from
  `lastSeenDay`, devices with push, and feature use (couples with busy items from the timetable, cycle sharing
  on, complaints / agreements / thanks totals). Writes `admin/stats` and a 90-day history.
- **Admin page tabs**: ภาพรวม (numbers + 30-day sparklines) · ประกาศ (banner, maintenance, min build) ·
  ความคิดเห็น (feedback list, mark done) · ช่วยผู้ใช้ (phase 2) · ระบบ (phase 3).
- **App side**: `<AppBanner>` reads `config/app` once per session (one read); maintenance shows a full-screen
  message for non-admins; `minBuild` above the running build triggers the service-worker update + reload.
  Build number = `__APP_BUILD__` (commit time) injected by Vite.
- **Feedback** row in Me → sheet (kind + text) → `feedback`.

### Phase 2 — support
- Admin page "ช่วยผู้ใช้": choose an action, fill the target, **Queue** → `adminRequests`. A card then says
  "กด Run workflow ใน GitHub" with a link to `admin-support.yml`, and shows each request's live status/result.
- `admin-support.yml` (manual + 15-min schedule as backup) runs `scripts/admin-support.ts`: for each queued
  request, re-checks that `by` still has the claim, runs it, writes result + `adminLog`.
- Actions: `lookup(email)` → uid, created, last seen, build, paired?, couple id, push devices, disabled — no
  content · `unpair(coupleId)` → status `ended`, `endedBy: 'admin'` · `clearInvite(email)` ·
  `disable(email)` / `enable(email)` · `deleteUser(email, confirm)` → PDPA erase (recursive delete of
  `users/{uid}`, their busy/cycleShare docs, invite, then the Auth user; typed email must match) ·
  `grant/revoke admin(email)`.
- Results containing emails are wiped after 7 days by the same job.

### Phase 3 — health and quota
> **Changed 2026-12-01:** the Monitoring API refuses `timeSeries.list` on projects without billing, so live quota
> reading and quota alerts were dropped. The ระบบ tab shows the Spark limits and links to the Firebase console usage
> page; the `roles/monitoring.viewer` grant was removed. Notifier-lag alerts remain.

- Stats job also reads Cloud Monitoring (`firestore.googleapis.com/document/{read,write,delete}_count`) for
  today and yesterday → `admin/health`, with notifier `lastRun` lag, last stats/support run, and recent
  failures of Notify/Deploy via the GitHub API (`actions: read`).
- Over 70 % of any daily quota, or notifier lag > 1 h → web push to admin devices (existing FCM path) once
  per day per alert, and a red card on the ระบบ tab.
- **Needs the owner once:** grant `roles/monitoring.viewer` to `firebase-adminsdk-fbsvc` (IAM). Until then the
  quota card says "ยังไม่ได้เปิดสิทธิ์อ่าน Monitoring".

### Privacy page
Add a section: what the admin sees (counts, account status, feedback you send), what they never see.

### Testing
- Rules tests (emulator, CI): admin vs non-admin on every new path; **admin denied** on users/**, couples/**
  content; feedback create limits; adminLog append-only; config readable signed-out.
- Unit tests (vitest): stats math, build compare, request validation, PDPA target list, alert thresholds.
- Job scripts split into pure functions (tested) + a thin Admin SDK shell.

## Left to the builder
Exact UI layout inside each tab, sparkline drawing, copy wording, index definitions the count queries need.

## Owner steps (asked at the time, never done silently)
1. Deploy rules + indexes before merge. 2. Merge. 3. Set the `ADMIN_EMAILS` secret and run `admin-grant`.
4. Grant `roles/monitoring.viewer` for the quota card.
