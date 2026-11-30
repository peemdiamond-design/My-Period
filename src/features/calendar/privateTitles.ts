import type { BusyItem } from './recurrence';

/** Private titles never go to the couple doc; they live in users/{uid}/private/busyTitles. */
export function splitForStorage<T extends Pick<BusyItem, 'title' | 'private'>>(item: T): { shared: T; privateTitle?: string } {
  if (!item.private) return { shared: item };
  return { shared: { ...item, title: '' }, privateTitle: item.title };
}

export function withPrivateTitles(items: BusyItem[], me: string, titles: Record<string, string>): BusyItem[] {
  return items.map((i) => (i.owner === me && i.private && titles[i.id] ? { ...i, title: titles[i.id] } : i));
}
