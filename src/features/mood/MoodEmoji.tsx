import { cx } from '../../ui/primitives';
import type { MoodDef } from './moods';
import './mood.css';

const SPOTS: [string, string, string][] = [['8%', '14%', ''], ['74%', '8%', 'd1'], ['80%', '46%', 'd2']];

/** One big animated emoji with its mood's particles. */
export function MoodEmoji({ def, emoji, stale, label }: { def: MoodDef; emoji: string; stale?: boolean; label: string }) {
  const [fx, motion] = def.fx;
  return (
    <span role="img" aria-label={label} className={cx('mood-emo', stale && 'stale')}>
      <span className="shadow" aria-hidden />
      <span className={`face a-${def.anim}`} aria-hidden>{emoji}</span>
      {SPOTS.map(([left, top, d]) => <span key={d || 'd0'} aria-hidden className={`p fx-${motion} ${d}`} style={{ left, top }}>{fx}</span>)}
    </span>
  );
}
