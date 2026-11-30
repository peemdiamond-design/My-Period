export type ComplaintLevel = 'mild' | 'annoyed' | 'serious';
export type Complaint = {
  id: string;
  author: string;
  text: string;
  level: ComplaintLevel;
  deliverAt: number;
  ackAt?: number;
  resolvedBy: string[];
  createdAt: number;
};
export type ComplaintState = 'scheduled' | 'awaiting_ack' | 'open' | 'resolved';

export const DELAY_HOURS = [0, 1, 2, 6] as const;
export type DelayHours = (typeof DELAY_HOURS)[number];
export const LEVEL_TH: Record<ComplaintLevel, string> = { mild: 'นิดหน่อย', annoyed: 'หงุดหงิด', serious: 'หนักมาก' };

export const deliverAtFor = (now: number, delayHours: DelayHours): number => now + delayHours * 3_600_000;

export function complaintState(c: Complaint, now: number, members: [string, string]): ComplaintState {
  if (members.every((m) => c.resolvedBy.includes(m))) return 'resolved';
  if (now < c.deliverAt) return 'scheduled';
  if (!c.ackAt) return 'awaiting_ack';
  return 'open';
}

export function markResolved(c: Complaint, uid: string): Complaint {
  return c.resolvedBy.includes(uid) ? c : { ...c, resolvedBy: [...c.resolvedBy, uid] };
}

/** Badge rule: the partner has to acknowledge; once one side confirms "cleared", the other is asked to. */
export function needsMyAction(c: Complaint, me: string, now: number, members: [string, string]): boolean {
  const st = complaintState(c, now, members);
  if (st === 'awaiting_ack') return c.author !== me;
  if (st === 'open') return c.resolvedBy.length > 0 && !c.resolvedBy.includes(me);
  return false;
}

/** Own complaints win over the delivered copy; newest first. */
export function mergeComplaints(mine: Complaint[], delivered: Complaint[]): Complaint[] {
  const byId = new Map<string, Complaint>();
  [...delivered, ...mine].forEach((c) => byId.set(c.id, c));
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
}
