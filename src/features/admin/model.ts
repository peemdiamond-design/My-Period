/** Admin-mode rules shared by the app and the GitHub Actions jobs. Pure: no Firebase imports. */

export type Banner = { text: string; tone: 'info' | 'warn'; until: number | null };
export type AppConfig = { banner: Banner | null; maintenance: { on: boolean; message: string }; minBuild: number };

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** Never throws: a missing or broken config/app means "no banner, no maintenance, no forced reload". */
export function parseConfig(d: unknown): AppConfig {
  const c = obj(d) ?? {};
  const b = obj(c.banner);
  const text = typeof b?.text === 'string' ? b.text.trim() : '';
  const m = obj(c.maintenance);
  return {
    banner: text ? { text, tone: b?.tone === 'warn' ? 'warn' : 'info', until: typeof b?.until === 'number' ? b.until : null } : null,
    maintenance: { on: m?.on === true, message: typeof m?.message === 'string' ? m.message : '' },
    minBuild: typeof c.minBuild === 'number' && c.minBuild > 0 ? c.minBuild : 0,
  };
}

export const bannerActive = (c: AppConfig, now: number): boolean => !!c.banner && (c.banner.until === null || now < c.banner.until);

/** A build of 0 means "unknown" (dev server): never force a reload then, or it would loop. */
export const needsReload = (minBuild: number, build: number): boolean => build > 0 && minBuild > build;

/** Asia/Bangkok calendar day as YYYY-MM-DD. */
export const bangkokDay = (ms: number): string => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);

export const ADMIN_ACTIONS = ['lookup', 'unpair', 'clearInvite', 'disable', 'enable', 'deleteUser', 'grantAdmin', 'revokeAdmin'] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];
export type RequestStatus = 'queued' | 'done' | 'failed' | 'refused';
export type AdminRequest = {
  action: AdminAction; target: string; confirm?: string; by: string; status: RequestStatus;
  createdAt: number; result?: Record<string, unknown>; doneAt?: number;
};

export const ACTION_TH: Record<AdminAction, string> = {
  lookup: 'ค้นหาผู้ใช้', unpair: 'ยกเลิกคู่', clearInvite: 'ลบโค้ดเชิญ', disable: 'ปิดบัญชี', enable: 'เปิดบัญชี',
  deleteUser: 'ลบข้อมูลทั้งหมด (PDPA)', grantAdmin: 'ให้สิทธิ์แอดมิน', revokeAdmin: 'ถอนสิทธิ์แอดมิน',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Error text in Thai, or null when the request may be queued / run. */
export function validateRequest(r: Pick<AdminRequest, 'action' | 'target' | 'confirm'>): string | null {
  if (!(ADMIN_ACTIONS as readonly string[]).includes(r.action)) return 'ไม่รู้จักคำสั่งนี้';
  const t = (r.target ?? '').trim();
  if (r.action === 'unpair') return t ? null : 'ใส่รหัสคู่';
  if (!EMAIL.test(t)) return 'ใส่อีเมลให้ถูกต้อง';
  if (r.action === 'deleteUser' && (r.confirm ?? '').trim() !== t) return 'พิมพ์อีเมลซ้ำให้ตรงเพื่อยืนยันการลบ';
  return null;
}

export const LIMITS = { reads: 50_000, writes: 20_000, deletes: 20_000 } as const;
export type Usage = { reads: number; writes: number; deletes: number };
export const ALERT_AT = 0.7;
export const quotaAlerts = (u: Usage): (keyof Usage)[] =>
  (Object.keys(LIMITS) as (keyof Usage)[]).filter((k) => u[k] >= LIMITS[k] * ALERT_AT);

export const NOTIFIER_LAG_ALERT_MS = 60 * 60_000;
export const RESULT_TTL_MS = 7 * 24 * 3600_000;

/** admin/stats, written hourly by scripts/admin-stats.ts. */
export type Stats = {
  updatedAt: number;
  users: number; newUsers7d: number; dau: number; wau: number; mau: number; pushUsers: number;
  couplesActive: number; couplesEnded: number;
  totals: { busy: number; timetableBusy: number; appointments: number; complaints: number; agreements: number; thanks: number; cycleShares: number };
  builds: Record<string, number>;
};
/** admin/stats/days/{day}: one row per Bangkok day for the trend lines. */
export type DayStat = { day: string; users: number; dau: number; couplesActive: number };
export type RunInfo = { name: string; conclusion: string | null; status: string; at: number; url: string };
/** admin/health, written by the same job. `usage` is null until Monitoring access is granted. */
export type Health = {
  updatedAt: number;
  usage: Usage | null; usageError: string | null;
  notifierLastRun: number | null;
  supportLastRun: number | null;
  runs: RunInfo[];
  alerts: string[];
  alertedDay?: string;
};
export type Feedback = { id: string; uid: string; kind: 'bug' | 'idea'; text: string; status: 'new' | 'done'; appBuild?: number; createdAt: number };
