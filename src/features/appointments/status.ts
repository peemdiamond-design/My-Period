export type ApptStatus = 'pending' | 'accepted' | 'declined' | 'countered' | 'cancelled';
export type Counter = { date: string; start: string; end: string; by: string };
export type Appt = {
  id: string;
  createdBy: string;
  title: string;
  date: string;
  start: string;
  end: string;
  place?: string;
  mapsUrl?: string;
  note?: string;
  status: ApptStatus;
  counter?: Counter;
  updatedAt: number;
  /** Who made the last change; lets the notifier tell the other person. */
  updatedBy?: string;
};
export type ApptAction = 'accept' | 'decline' | 'counter' | 'cancel';

/** Who must answer next: the creator's uid after a counter, 'invitee' while pending, otherwise nobody. */
export function waitingOn(a: Appt): string | 'invitee' | null {
  if (a.status === 'pending') return 'invitee';
  if (a.status === 'countered') return a.createdBy;
  return null;
}

const mustAnswer = (a: Appt, actor: string) =>
  (a.status === 'pending' && actor !== a.createdBy) || (a.status === 'countered' && actor === a.createdBy);

export function transition(a: Appt, actor: string, action: ApptAction, counter?: Counter, now = Date.now()): Appt {
  const fail = () => { throw new Error('not_allowed'); };
  const base = { ...a, updatedAt: now, updatedBy: actor };
  switch (action) {
    case 'accept':
      if (!mustAnswer(a, actor)) fail();
      if (a.status === 'countered' && a.counter) {
        const { counter: c, ...rest } = base;
        return { ...rest, date: c!.date, start: c!.start, end: c!.end, status: 'accepted' };
      }
      return { ...base, status: 'accepted' };
    case 'decline':
      if (!mustAnswer(a, actor)) fail();
      return { ...base, status: 'declined' };
    case 'counter':
      if (a.status !== 'pending' || actor === a.createdBy || !counter) fail();
      return { ...base, status: 'countered', counter: { ...counter!, by: actor } };
    case 'cancel':
      if (!['pending', 'accepted', 'countered'].includes(a.status)) fail();
      return { ...base, status: 'cancelled' };
  }
}

export const pendingForMe = (list: Appt[], me: string): number =>
  list.filter((a) => (a.status === 'pending' && a.createdBy !== me) || (a.status === 'countered' && a.createdBy === me)).length;

export const STATUS_TH: Record<ApptStatus, { label: string; tone: 'accent' | 'ok' | 'warn' | 'muted' }> = {
  pending: { label: 'รอตอบ', tone: 'accent' },
  accepted: { label: 'ตอบรับแล้ว', tone: 'ok' },
  declined: { label: 'ปฏิเสธ', tone: 'muted' },
  countered: { label: 'เสนอเวลาใหม่', tone: 'warn' },
  cancelled: { label: 'ยกเลิก', tone: 'muted' },
};
