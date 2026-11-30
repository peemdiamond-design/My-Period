import { shortThai, today } from '../../lib/dates';
import { Card, HeroCard } from '../../ui/primitives';
import { usePartnerCycle } from './CycleShareSync';
import { PARTNER_TIPS, partnerPhase } from './shareSummary';

const PHASE_LABEL = { period: 'ประจำเดือน', pms: 'ช่วง PMS', normal: 'ช่วงปกติ', late: 'ใกล้ถึงกำหนด', unknown: '' } as const;

export function PartnerCycleCard({ withTips = false, soft = false }: { withTips?: boolean; soft?: boolean }) {
  const s = usePartnerCycle();
  if (!s) return null;
  const p = partnerPhase(s, today());
  if (p.phase === 'unknown') return null;
  const headline =
    p.phase === 'period' ? `ประจำเดือนวันที่ ${p.dayOfPeriod}` :
    p.phase === 'late' ? 'ประจำเดือนอาจมาได้ทุกวัน' :
    `ประจำเดือนจะมาในอีก ${p.daysUntil} วัน`;
  const tips = PARTNER_TIPS[p.phase](s.name);
  const fertile = p.fertileToday === 'ovulation' ? ' · วันตกไข่ (ประมาณ)' : p.fertileToday === 'fertile' ? ' · ช่วงเจริญพันธุ์' : '';
  return (
    <>
      {soft ? (
        <Card className="grid gap-0.5">
          <p className="text-xs text-muted">{s.name} · {PHASE_LABEL[p.phase]}{fertile}</p>
          <p className="text-lg font-bold leading-tight text-accent">{headline}</p>
          <p className="text-sm text-muted">{p.next && p.phase !== 'period' ? `คาดว่า ${shortThai(p.next)} · ` : ''}{tips[0]}</p>
        </Card>
      ) : (
        <HeroCard className="grid gap-1">
          <p className="text-xs opacity-90">{s.name} · {PHASE_LABEL[p.phase]}{fertile}</p>
          <p className="text-2xl font-bold leading-tight">{headline}</p>
          <p className="text-sm opacity-95">{p.next && p.phase !== 'period' ? `คาดว่า ${shortThai(p.next)} · ` : ''}{tips[0]}</p>
        </HeroCard>
      )}
      {withTips && (
        <Card>
          <h2 className="mb-2 font-bold">ดูแล {s.name} ช่วงนี้</h2>
          <ul className="grid gap-2 text-sm">{tips.map((t) => <li key={t} className="rounded-xl bg-pill-bg px-3 py-2 text-pill-ink">{t}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
