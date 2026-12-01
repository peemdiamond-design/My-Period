import { useEffect, useState } from 'react';
import { getIdTokenResult, type User } from 'firebase/auth';

/** True when the signed-in user carries the `admin` custom claim (set by the admin-grant workflow). */
export function useIsAdmin(user: User | null): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    if (!user) { setAdmin(false); return; }
    // Force-refresh once per mount so a fresh grant shows without signing out.
    getIdTokenResult(user, true).then((t) => { if (live) setAdmin(t.claims.admin === true); }).catch(() => { if (live) setAdmin(false); });
    return () => { live = false; };
  }, [user]);
  return admin;
}
