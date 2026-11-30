/** Two partners redeeming each other's codes at once can create two active couples: keep the oldest. */
export function pickActiveCouple<T extends { id: string; createdAt: number }>(list: T[]): { keep: T | null; extras: T[] } {
  if (list.length <= 1) return { keep: list[0] ?? null, extras: [] };
  const key = (x: T) => (Number.isFinite(x.createdAt) ? x.createdAt : Number.MAX_SAFE_INTEGER);
  const sorted = [...list].sort((a, b) => key(a) - key(b));
  return { keep: sorted[0], extras: sorted.slice(1) };
}
