import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Logo } from './ui/Logo';
import { ToastProvider } from './ui/Toast';
import { ShellWithBadges } from './ui/ShellWithBadges';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { SignInPage } from './features/auth/SignInPage';
import { useTheme } from './features/theme/ThemeProvider';
import { LockProvider } from './features/lock/LockProvider';
import { CycleProvider } from './features/cycle/CycleProvider';
import { CycleShareSync } from './features/cycle/CycleShareSync';
import { CycleOnboarding } from './features/cycle/CycleOnboarding';
import { CyclePage } from './features/cycle/CyclePage';
import { StatsPage } from './features/cycle/StatsPage';
import { CoupleProvider } from './features/couple/CoupleProvider';
import { PairPage } from './features/couple/PairPage';
import { CalendarPage } from './features/calendar/CalendarPage';
import { AppointmentsPage } from './features/appointments/AppointmentsPage';
import { UsPage } from './features/us/UsPage';
import { HomePage } from './features/home/HomePage';
import { MePage } from './features/me/MePage';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { TimetablePage } from './features/timetable/TimetablePage';
import { AppStatus } from './features/admin/AppStatus';
import { pingLastSeen } from './features/admin/lastSeen';
import { syncPush } from './features/notify/push';
import { PeopleSync } from './features/calendar/PeopleSync';
import { FamilyProvider } from './features/family/FamilyProvider';
import { FamilyHomePage } from './features/family/FamilyHomePage';
import { FamilyCalendarPage } from './features/family/FamilyCalendarPage';
import { FamilyEventsPage } from './features/family/FamilyEventsPage';
import { ChoresPage } from './features/family/ChoresPage';
import { ShoppingPage } from './features/family/ShoppingPage';
import { BoardPage } from './features/family/BoardPage';
import { FamilySettingsPage } from './features/family/FamilySettingsPage';
import { NewFamilyPage } from './features/family/NewFamilyPage';

// Admin code stays out of everyone else's bundle.
const AdminPage = lazy(() => import('./features/admin/AdminPage'));

function Splash() {
  return <div role="status" aria-label="กำลังเปิด WeFlow" className="grid min-h-dvh place-items-center"><div className="animate-[ff-fade_.4s_ease-out_both]"><Logo size={72} /></div></div>;
}

/** Applies the theme saved on the profile when signing in on a new device. */
function ThemeFromProfile() {
  const { profile } = useAuth();
  const { mode, setMode } = useTheme();
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem('ff_theme'); } catch { /* blocked */ }
    if (profile && !stored && profile.theme !== mode) setMode(profile.theme);
  }, [profile, mode, setMode]);
  return null;
}

function Gate() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { if (user) { void pingLastSeen(user.uid); void syncPush(user.uid); } }, [user]);
  if (loading) return <Splash />;
  if (!user) {
    if (pathname === '/privacy') return <main className="mx-auto grid max-w-lg gap-4 px-4 py-6"><PrivacyPage back="/" /></main>;
    return <SignInPage />;
  }
  return (
    <LockProvider>
      <ToastProvider>
        <CycleProvider>
          <CoupleProvider>
          <FamilyProvider>
            <ThemeFromProfile />
            <PeopleSync />
            <CycleShareSync />
            <CycleOnboarding />
            <Routes>
              <Route element={<ShellWithBadges />}>
                <Route index element={<HomePage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="timetable" element={<TimetablePage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="appointments/new" element={<AppointmentsPage create />} />
                <Route path="us" element={<UsPage />} />
                <Route path="me" element={<MePage />} />
                <Route path="cycle" element={<CyclePage />} />
                <Route path="cycle/stats" element={<StatsPage />} />
                <Route path="pair" element={<PairPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="admin/*" element={<Suspense fallback={<Splash />}><AdminPage /></Suspense>} />
                <Route path="join/:code" element={<PairPage />} />
                <Route path="family/new" element={<NewFamilyPage />} />
                <Route path="fjoin/:code" element={<NewFamilyPage />} />
                <Route path="f/:fid" element={<FamilyHomePage />} />
                <Route path="f/:fid/calendar" element={<FamilyCalendarPage />} />
                <Route path="f/:fid/events" element={<FamilyEventsPage />} />
                <Route path="f/:fid/chores" element={<ChoresPage />} />
                <Route path="f/:fid/shopping" element={<ShoppingPage />} />
                <Route path="f/:fid/board" element={<BoardPage />} />
                <Route path="f/:fid/settings" element={<FamilySettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </FamilyProvider>
          </CoupleProvider>
        </CycleProvider>
      </ToastProvider>
    </LockProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppStatus>
          <Gate />
        </AppStatus>
      </AuthProvider>
    </BrowserRouter>
  );
}
