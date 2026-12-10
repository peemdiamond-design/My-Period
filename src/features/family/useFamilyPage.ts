import { useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useFamilies } from './FamilyProvider';
import { canManage, isAdmin, roleOf, type Family, type Role } from './model';

export type FamilyPageCtx = { f: Family; uid: string; role: Role; admin: boolean; manager: boolean; nameOf: (u: string) => string };

/** The family named in the URL, if I'm in it. `gone` means it finished loading and I'm not a member. */
export function useFamilyPage(): { ctx: FamilyPageCtx | null; gone: boolean } {
  const { fid } = useParams();
  const { user } = useAuth();
  const { byId, loading } = useFamilies();
  const f = byId(fid);
  if (!f || !user) return { ctx: null, gone: !loading && !!user };
  return {
    gone: false,
    ctx: { f, uid: user.uid, role: roleOf(f, user.uid), admin: isAdmin(f, user.uid), manager: canManage(f, user.uid), nameOf: (u) => (u === user.uid ? 'ฉัน' : f.names?.[u] || 'สมาชิก') },
  };
}
