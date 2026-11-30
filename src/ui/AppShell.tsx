import { NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, HeartHandshake, Home, MessageCircleHeart, UserRound } from 'lucide-react';
import { cx } from './primitives';

export type TabBadges = Partial<Record<'appointments' | 'us', number>>;

const TABS = [
  { to: '/', label: 'หน้าหลัก', icon: Home, key: 'home' },
  { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, key: 'calendar' },
  { to: '/appointments', label: 'นัด', icon: HeartHandshake, key: 'appointments' },
  { to: '/us', label: 'เรา', icon: MessageCircleHeart, key: 'us' },
  { to: '/me', label: 'ฉัน', icon: UserRound, key: 'me' },
] as const;

export function AppShell({ badges = {} }: { badges?: TabBadges }) {
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <main className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <nav aria-label="เมนูหลัก" className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)]" style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map(({ to, label, icon: Icon, key }) => {
            const n = (badges as Record<string, number | undefined>)[key];
            return (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px]', isActive ? 'font-bold text-accent' : 'text-muted')}>
                <Icon size={22} strokeWidth={2} aria-hidden />
                {label}
                {!!n && <span className="absolute right-[calc(50%-20px)] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">{n}</span>}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
