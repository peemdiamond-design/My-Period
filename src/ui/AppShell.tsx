import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { CalendarDays, HeartHandshake, Home, ListChecks, MessageCircleHeart, ShoppingBasket, UserRound } from 'lucide-react';
import { cx } from './primitives';

export type TabBadges = Partial<Record<'appointments' | 'us' | 'chores' | 'shopping', number>>;

const COUPLE_TABS = [
  { to: '/', label: 'หน้าหลัก', icon: Home, key: 'home' },
  { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, key: 'calendar' },
  { to: '/appointments', label: 'นัด', icon: HeartHandshake, key: 'appointments' },
  { to: '/us', label: 'เรา', icon: MessageCircleHeart, key: 'us' },
  { to: '/me', label: 'ฉัน', icon: UserRound, key: 'me' },
] as const;

const familyTabs = (fid: string) => [
  { to: `/f/${fid}`, label: 'บ้าน', icon: Home, key: 'home' },
  { to: `/f/${fid}/calendar`, label: 'ปฏิทิน', icon: CalendarDays, key: 'calendar' },
  { to: `/f/${fid}/chores`, label: 'งานบ้าน', icon: ListChecks, key: 'chores' },
  { to: `/f/${fid}/shopping`, label: 'ซื้อของ', icon: ShoppingBasket, key: 'shopping' },
  { to: '/me', label: 'ฉัน', icon: UserRound, key: 'me' },
];

/** /f/{fid}/... is family mode: its own tabs and the family theme. */
export const familyIdFromPath = (path: string): string | null => /^\/f\/([^/]+)/.exec(path)?.[1] ?? null;

export function AppShell({ badges = {} }: { badges?: TabBadges }) {
  const { pathname } = useLocation();
  const fid = familyIdFromPath(pathname);
  const tabs = fid ? familyTabs(fid) : COUPLE_TABS;
  return (
    <div className={cx('mx-auto min-h-dvh max-w-lg', fid && 'mode-family')}>
      <main key={pathname} className="page-enter grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <nav aria-label="เมนูหลัก" className={cx('glass fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)]', fid && 'mode-family')} style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map(({ to, label, icon: Icon, key }) => {
            const n = (badges as Record<string, number | undefined>)[key];
            return (
              <NavLink key={to} to={to} end={to === '/' || to === `/f/${fid}`} aria-label={n ? `${label} (${n} ใหม่)` : undefined}
                className={({ isActive }) => cx('group relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-xs', isActive ? 'font-bold text-accent' : 'text-muted')}>
                {({ isActive }) => (<>
                  <span className={cx('grid h-8 w-14 place-items-center rounded-full transition-colors duration-200', isActive && 'bg-pill-bg')}>
                    <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden />
                  </span>
                  {label}
                  {!!n && <span aria-hidden className="absolute right-[calc(50%-24px)] top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold leading-none text-on-accent ring-2 ring-[var(--bg)]">{n > 9 ? '9+' : n}</span>}
                </>)}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
