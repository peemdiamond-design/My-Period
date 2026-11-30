import { useAuth } from '../features/auth/AuthProvider';
import { useCouple } from '../features/couple/CoupleProvider';
import { useAppointments } from '../features/appointments/apptRepo';
import { pendingForMe } from '../features/appointments/status';
import { needsMyAccept } from '../features/us/agreements';
import { needsMyAction } from '../features/us/complaints';
import { useAgreements, useComplaints } from '../features/us/usRepo';
import { AppShell } from './AppShell';

export function ShellWithBadges() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const appts = useAppointments();
  const complaints = useComplaints();
  const agreements = useAgreements();
  if (!user || !couple) return <AppShell />;
  const us = complaints.filter((c) => needsMyAction(c, user.uid, Date.now(), couple.members)).length + agreements.filter((a) => needsMyAccept(a, user.uid)).length;
  return <AppShell badges={{ appointments: pendingForMe(appts, user.uid), us }} />;
}
