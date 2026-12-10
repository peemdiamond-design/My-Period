import { Cake, Flower2, Star } from 'lucide-react';
import type { DateKind } from './model';

/** Icon for an important-date kind (birthday, anniversary, other). Decorative: the kind is also written out. */
export function DateKindIcon({ kind, size = 16 }: { kind: DateKind; size?: number }) {
  const Icon = kind === 'birthday' ? Cake : kind === 'anniversary' ? Flower2 : Star;
  return <Icon size={size} aria-hidden className="inline shrink-0 align-[-3px] text-accent" />;
}
