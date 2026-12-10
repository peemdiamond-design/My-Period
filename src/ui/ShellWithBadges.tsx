import { useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useCouple } from '../features/couple/CoupleProvider';
import { useAppointments } from '../features/appointments/apptRepo';
import { pendingForMe } from '../features/appointments/status';
import { useChores, useShopping } from '../features/family/familyRepo';
import { choreFor, isDone } from '../features/family/model';
import { needsMyAccept } from '../features/us/agreements';
import { needsMyAction } from '../features/us/complaints';
import { useAgreements, useComplaints } from '../features/us/usRepo';
import { keyOf, today } from '../lib/dates';
import { AppShell, familyIdFromPath } from './AppShell';

function FamilyShell({ fid, uid }: { fid: string; uid: string }) {
  const chores = useChores(fid);
  const shop = useShopping(fid);
  const tk = keyOf(today());
  return <AppShell badges={{ chores: chores.filter((c) => choreFor(c, tk).includes(uid) && !isDone(c, tk)).length, shopping: shop.filter((s) => !s.done).length }} />;
}

export function ShellWithBadges() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const { pathname } = useLocation();
  const fid = familyIdFromPath(pathname);
  const appts = useAppointments();
  const complaints = useComplaints();
  const agreements = useAgreements();
  if (user && fid) return <FamilyShell fid={fid} uid={user.uid} />;
  if (!user || !couple) return <AppShell />;
  const us = complaints.filter((c) => needsMyAction(c, user.uid, Date.now(), couple.members)).length + agreements.filter((a) => needsMyAccept(a, user.uid)).length;
  return <AppShell badges={{ appointments: pendingForMe(appts, user.uid), us }} />;
}
