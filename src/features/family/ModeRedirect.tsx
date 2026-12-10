import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { readMode, useFamilies } from './FamilyProvider';

const KEY = 'ff_mode_restored';

/** Once per app start, opens the family I used last (if I'm still in it) instead of couple Home. */
export function ModeRedirect() {
  const { families, loading } = useFamilies();
  const nav = useNavigate();
  useEffect(() => {
    if (loading) return;
    let done = false;
    try { done = sessionStorage.getItem(KEY) === '1'; sessionStorage.setItem(KEY, '1'); } catch { /* blocked */ }
    if (done) return;
    const m = readMode();
    if (m !== 'couple' && families.some((f) => f.id === m)) nav(`/f/${m}`, { replace: true });
  }, [loading, families, nav]);
  return null;
}
