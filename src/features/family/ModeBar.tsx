import { Link, useLocation } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCouple } from '../couple/CoupleProvider';
import { cx } from '../../ui/primitives';
import { familyIdFromPath } from '../../ui/AppShell';
import { saveMode, useFamilies } from './FamilyProvider';
import { MAX_FAMILIES } from './model';

/** "💕 แฟน | 🏠 บ้าน..." — switch between the couple and each family. */
export function ModeBar() {
  const { couple } = useCouple();
  const { families } = useFamilies();
  const { pathname } = useLocation();
  const fid = familyIdFromPath(pathname);
  const chip = (active: boolean) => cx('flex min-h-[38px] shrink-0 items-center gap-1 rounded-full border px-3.5 text-sm font-bold transition', active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-card text-ink');
  return (
    <nav aria-label="สลับโหมด" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
      <Link to="/" onClick={() => saveMode('couple')} className={chip(!fid)} aria-current={!fid ? 'page' : undefined}>💕 {couple ? 'แฟน' : 'ของฉัน'}</Link>
      {families.map((f) => (
        <Link key={f.id} to={`/f/${f.id}`} onClick={() => saveMode(f.id)} className={chip(fid === f.id)} aria-current={fid === f.id ? 'page' : undefined}>🏠 {f.name}</Link>
      ))}
      {families.length < MAX_FAMILIES && (
        <Link to="/family/new" className={cx(chip(false), 'border-dashed text-muted')}><Plus size={16} aria-hidden /> บ้าน</Link>
      )}
    </nav>
  );
}
