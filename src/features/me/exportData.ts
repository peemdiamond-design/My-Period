type Busyish = { owner: string; private: boolean };

export type ExportInput<B extends Busyish = Busyish> = {
  uid: string;
  profile: unknown;
  cycle: unknown;
  couple: unknown;
  busy: B[];
  appts: unknown[];
  complaints: unknown[];
  agreements: unknown[];
  thanks: unknown[];
};

/** My own private data + shared couple data. The partner's private busy items are left out entirely. */
export function buildExport<B extends Busyish>(input: ExportInput<B>, now: Date) {
  return {
    app: 'fanflow' as const,
    version: 1 as const,
    exportedAt: now.toISOString(),
    data: {
      profile: input.profile,
      cycle: input.cycle,
      couple: input.couple,
      busy: input.busy.filter((b) => b.owner === input.uid || !b.private),
      appointments: input.appts,
      complaints: input.complaints,
      agreements: input.agreements,
      thanks: input.thanks,
    },
  };
}

export function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
