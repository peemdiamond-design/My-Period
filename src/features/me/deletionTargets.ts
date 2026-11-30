/** Every document holding my data, in delete order (users/{uid} last, since subcollections outlive their parent). */
export function deletionTargets(uid: string, couples: { id: string; myBusyIds: string[] }[], pendingInvite?: string | null): string[] {
  const out: string[] = pendingInvite ? [`invites/${pendingInvite}`] : [];
  for (const c of couples) {
    c.myBusyIds.forEach((b) => out.push(`couples/${c.id}/busy/${b}`));
    out.push(`couples/${c.id}/cycleShare/${uid}`);
  }
  out.push(`users/${uid}/private/cycle`, `users/${uid}/private/busyTitles`, `users/${uid}/private/push`, `users/${uid}/meta/profile`, `users/${uid}`);
  return out;
}
