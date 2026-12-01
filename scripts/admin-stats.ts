/**
 * Hourly admin stats + health (admin-stats workflow). Counts only — never reads couples' content.
 * Writes admin/stats, admin/stats/days/{day}, admin/health; pushes an alert to admins once a day when needed.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { applicationDefault } from 'firebase-admin/app';
import { bangkokDay, NOTIFIER_LAG_ALERT_MS, quotaAlerts, type Health, type RunInfo, type Stats, type Usage } from '../src/features/admin/model';
import { adminUids, init, PROJECT_ID, REPO } from './adminShared';

const { db, auth, messaging } = init();
const DAY = 24 * 3600_000;
const count = async (q: FirebaseFirestore.Query) => (await q.count().get()).data().count;

async function authUsers(now: number) {
  let total = 0, recent = 0, page: string | undefined;
  do {
    const r = await auth.listUsers(1000, page);
    total += r.users.length;
    recent += r.users.filter((u) => now - Date.parse(u.metadata.creationTime) < 7 * DAY).length;
    page = r.pageToken;
  } while (page);
  return { total, recent };
}

// Devices with push: reads every private doc under users, so only once a Bangkok day (carried forward otherwise).
async function pushUsersDaily(today: string): Promise<number> {
  const prev = (await db.doc('admin/stats').get()).data();
  if (prev?.pushDay === today && typeof prev.pushUsers === 'number') return prev.pushUsers;
  const docs = await db.collectionGroup('private').select('tokens').get();
  return docs.docs.filter((d) => d.id === 'push' && Object.keys(d.get('tokens') ?? {}).length > 0).length;
}

async function stats(now: number): Promise<Stats & { pushDay: string }> {
  const today = bangkokDay(now), d7 = bangkokDay(now - 6 * DAY), d30 = bangkokDay(now - 29 * DAY);
  const users = db.collection('users'), couples = db.collection('couples'), cg = (n: string) => db.collectionGroup(n);
  const [a, dau, wau, mau, pushUsers, couplesActive, couplesEnded, busy, timetableBusy, appointments, complaints, agreements, thanks, cycleShares, seenToday] = await Promise.all([
    authUsers(now),
    count(users.where('lastSeenDay', '==', today)),
    count(users.where('lastSeenDay', '>=', d7)),
    count(users.where('lastSeenDay', '>=', d30)),
    pushUsersDaily(today),
    count(couples.where('status', '==', 'active')),
    count(couples.where('status', '==', 'ended')),
    count(cg('busy')),
    count(cg('busy').where('courseId', '!=', null)),
    count(cg('appointments')),
    count(cg('complaints')),
    count(cg('agreements')),
    count(cg('thanks')),
    count(cg('cycleShare')),
    users.where('lastSeenDay', '==', today).select('appBuild').get(),
  ]);
  const builds: Record<string, number> = {};
  seenToday.docs.forEach((d) => { const b = String(d.get('appBuild') ?? 0); builds[b] = (builds[b] ?? 0) + 1; });
  return {
    updatedAt: now, users: a.total, newUsers7d: a.recent, dau, wau, mau, pushUsers, couplesActive, couplesEnded,
    totals: { busy, timetableBusy, appointments, complaints, agreements, thanks, cycleShares }, builds, pushDay: today,
  };
}

/** Spark quotas reset at midnight Pacific time. */
function pacificMidnight(now: number): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(now)).map((p) => [p.type, p.value]));
  const since = ((Number(parts.hour) % 24) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return now - since;
}

async function usage(now: number): Promise<{ usage: Usage | null; error: string | null }> {
  try {
    const token = (await applicationDefault().getAccessToken()).access_token;
    const start = new Date(pacificMidnight(now)).toISOString(), end = new Date(now).toISOString();
    const secs = Math.max(60, Math.ceil((now - pacificMidnight(now)) / 1000));
    const sum = async (metric: string) => {
      const q = new URLSearchParams({
        filter: `metric.type="firestore.googleapis.com/document/${metric}"`,
        'interval.startTime': start, 'interval.endTime': end,
        'aggregation.alignmentPeriod': `${secs}s`, 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM',
      });
      const r = await fetch(`https://monitoring.googleapis.com/v3/projects/${PROJECT_ID}/timeSeries?${q}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) {
        // Stored in admin/health only (admin-only), never printed to the public Actions log.
        const err = ((await r.json().catch(() => ({}))) as { error?: { status?: string; message?: string } }).error;
        throw new Error(`Monitoring ${r.status} ${err?.status ?? ''}: ${(err?.message ?? '').slice(0, 160)}`.trim());
      }
      const j = (await r.json()) as { timeSeries?: { points?: { value: { int64Value?: string } }[] }[] };
      return (j.timeSeries ?? []).flatMap((t) => t.points ?? []).reduce((n, p) => n + Number(p.value.int64Value ?? 0), 0);
    };
    const [reads, writes, deletes] = await Promise.all([sum('read_count'), sum('write_count'), sum('delete_count')]);
    return { usage: { reads, writes, deletes }, error: null };
  } catch (e) {
    return { usage: null, error: String((e as Error).message ?? e).slice(0, 200) };
  }
}

async function runs(): Promise<RunInfo[]> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return [];
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=12`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
    if (!r.ok) return [];
    const j = (await r.json()) as { workflow_runs: { name: string; conclusion: string | null; status: string; created_at: string; html_url: string }[] };
    return j.workflow_runs.map((w) => ({ name: w.name, conclusion: w.conclusion, status: w.status, at: Date.parse(w.created_at), url: w.html_url }));
  } catch { return []; }
}

async function alertAdmins(alerts: string[]) {
  const text = alerts.map((a) => (a === 'notifier' ? 'ระบบแจ้งเตือนไม่ได้รันเกิน 1 ชม.' : `โควตา${a === 'reads' ? 'อ่าน' : a === 'writes' ? 'เขียน' : 'ลบ'}เกิน 70%`)).join(' · ');
  for (const uid of await adminUids()) {
    const tokens = Object.keys((await db.doc(`users/${uid}/private/push`).get()).data()?.tokens ?? {});
    if (!tokens.length) continue;
    await messaging.sendEachForMulticast({ tokens, data: { title: 'FanFlow แอดมิน: ต้องดู', body: text, url: '/admin', tag: 'admin-alert' }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
  }
}

async function main() {
  const now = Date.now(), today = bangkokDay(now);
  const s = await stats(now);
  await db.doc('admin/stats').set(s);
  await db.doc(`admin/stats/days/${today}`).set({ day: today, users: s.users, dau: s.dau, couplesActive: s.couplesActive });

  const prev = ((await db.doc('admin/health').get()).data() ?? {}) as Partial<Health>;
  const notifierLastRun = Number((await db.doc('system/notifier').get()).data()?.lastRun) || null;
  const { usage: u, error } = await usage(now);
  const alerts: string[] = [...(u ? quotaAlerts(u) : []), ...(notifierLastRun && now - notifierLastRun > NOTIFIER_LAG_ALERT_MS ? ['notifier'] : [])];
  const health: Health = {
    updatedAt: now, usage: u, usageError: error, notifierLastRun,
    supportLastRun: prev.supportLastRun ?? null, runs: await runs(), alerts, alertedDay: prev.alertedDay,
  };
  if (alerts.length && prev.alertedDay !== today) { await alertAdmins(alerts); health.alertedDay = today; }
  await db.doc('admin/health').set({ ...health, alertedDay: health.alertedDay ?? FieldValue.delete() }, { merge: true });

  // Keep 90 days of history.
  const old = await db.collection('admin/stats/days').where('day', '<', bangkokDay(now - 90 * DAY)).get();
  if (!old.empty) { const b = db.batch(); old.docs.forEach((d) => b.delete(d.ref)); await b.commit(); }
  // Public repo: no numbers in the log.
  console.log(`stats ok${alerts.length ? ' · alerts raised' : ''}${error ? ' · usage unavailable' : ''}`);
}

main().then(() => process.exit(0)).catch((e) => { console.error('failed:', (e as { code?: string }).code ?? (e as Error).name); process.exit(1); });
