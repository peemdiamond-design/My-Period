export type AgreementStatus = 'proposed' | 'active' | 'cancel_requested' | 'cancelled';
export type Agreement = {
  id: string;
  text: string;
  proposedBy: string;
  acceptedBy: string[];
  version: number;
  status: AgreementStatus;
  cancelRequestedBy?: string;
};

const notAllowed = (): never => { throw new Error('not_allowed'); };

export function acceptAgreement(a: Agreement, uid: string): Agreement {
  if (a.status !== 'proposed') notAllowed();
  if (a.acceptedBy.includes(uid)) return a;
  const acceptedBy = [...a.acceptedBy, uid];
  return { ...a, acceptedBy, status: acceptedBy.length >= 2 ? 'active' : 'proposed' };
}

export function editAgreement(a: Agreement, uid: string, text: string): Agreement {
  if (a.status === 'cancelled') notAllowed();
  const { cancelRequestedBy: _c, ...rest } = a;
  void _c;
  return { ...rest, text: text.trim(), proposedBy: uid, acceptedBy: [uid], version: a.version + 1, status: 'proposed' };
}

export function requestCancel(a: Agreement, uid: string): Agreement {
  if (a.status !== 'active') notAllowed();
  return { ...a, status: 'cancel_requested', cancelRequestedBy: uid };
}

export function confirmCancel(a: Agreement, uid: string): Agreement {
  if (a.status !== 'cancel_requested' || a.cancelRequestedBy === uid) notAllowed();
  return { ...a, status: 'cancelled' };
}

export const needsMyAccept = (a: Agreement, me: string): boolean =>
  (a.status === 'proposed' && !a.acceptedBy.includes(me)) || (a.status === 'cancel_requested' && a.cancelRequestedBy !== me);
