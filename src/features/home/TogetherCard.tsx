import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { keyOf, parseKey, THAI_MONTHS_SHORT, today } from '../../lib/dates';
import { cx } from '../../ui/primitives';
import { togetherStats } from './together';

const thaiDate = (key: string, withYear = true) => { const d = parseKey(key); return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}${withYear ? ` ${d.getFullYear() + 543}` : ''}`; };

function Face({ name, photo, tone }: { name: string; photo?: string | null; tone: 'me' | 'her' }) {
  return photo
    ? <img src={photo} alt="" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full border-2 border-white/80 object-cover" />
    : <span className={cx('grid h-11 w-11 place-items-center rounded-full border-2 border-white/80 text-base font-bold text-ink', tone === 'me' ? 'bg-me' : 'bg-her')}>{(name || '?')[0]}</span>;
}

/** Home hero: how long you've been together and the next milestone. */
export function TogetherCard({ since, me, partner }: {
  since: string | null; me: { name: string; photo?: string | null }; partner: { name: string; photo?: string | null };
}) {
  const stats = since ? togetherStats(since, keyOf(today())) : null;
  if (!since || !stats) {
    return (
      <Link to="/me" className="flex items-center justify-between gap-3 rounded-[22px] border-2 border-dashed border-accent/60 p-4">
        <span className="flex items-center gap-3">
          <Heart size={22} className="shrink-0 fill-accent text-accent" aria-hidden />
          <span><span className="block font-bold">ตั้งวันเริ่มคบ</span><span className="block text-sm text-muted">แล้วแอปจะนับวันและเตือนวันครบรอบให้</span></span>
        </span>
        <span aria-hidden className="text-accent">›</span>
      </Link>
    );
  }
  return (
    <section aria-label="คบกันมา" className="relative overflow-hidden rounded-[26px] bg-hero p-5 text-hero-ink">
      <Heart aria-hidden size={140} strokeWidth={1.5} className="pointer-events-none absolute -right-6 -top-6 opacity-15" />
      <div className="flex items-center gap-2">
        <div className="flex items-center -space-x-2"><Face name={me.name} photo={me.photo} tone="me" /><Face name={partner.name} photo={partner.photo} tone="her" /></div>
        <p className="text-sm opacity-90">{me.name} <Heart size={12} className="inline fill-current align-[-1px]" aria-hidden /> {partner.name}</p>
      </div>
      <p className="mt-4 text-sm font-semibold opacity-90">คบกันมา</p>
      <p className="flex items-baseline gap-2 leading-none">
        <span className="text-6xl font-bold tabular-nums tracking-tight">{stats.days.toLocaleString('th-TH')}</span>
        <span className="text-xl font-bold">วัน</span>
      </p>
      <p className="mt-2 text-sm opacity-90">ตั้งแต่ {thaiDate(since)}</p>
      <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/25 px-3 py-1.5 text-sm font-bold backdrop-blur">
        {stats.today ? <>วันนี้{stats.today} 🎉</> : <>อีก {stats.next.inDays} วัน {stats.next.label} · {thaiDate(stats.next.date, false)}</>}
      </div>
    </section>
  );
}
