import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './ui/AppShell';
import { PageHeader } from './ui/primitives';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { SignInPage } from './features/auth/SignInPage';
import { Logo } from './ui/Logo';
import { ToastProvider } from './ui/Toast';
import { CycleProvider } from './features/cycle/CycleProvider';
import { CyclePage } from './features/cycle/CyclePage';
import { StatsPage } from './features/cycle/StatsPage';
import { CoupleProvider } from './features/couple/CoupleProvider';
import { PairPage } from './features/couple/PairPage';
import { CycleShareSync } from './features/cycle/CycleShareSync';
import { CalendarPage } from './features/calendar/CalendarPage';
import { AppointmentsPage } from './features/appointments/AppointmentsPage';
import { UsPage } from './features/us/UsPage';

const Placeholder = ({ title }: { title: string }) => <PageHeader title={title} sub="กำลังสร้าง" />;

function Splash() {
  return <div className="grid min-h-dvh place-items-center"><Logo size={72} /></div>;
}

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user) return <SignInPage />;
  return (
    <ToastProvider>
    <CycleProvider>
    <CoupleProvider>
    <CycleShareSync />
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Placeholder title="หน้าหลัก" />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="appointments" element={<AppointmentsPage />} />
        <Route path="appointments/new" element={<AppointmentsPage create />} />
        <Route path="us" element={<UsPage />} />
        <Route path="me" element={<Placeholder title="ฉัน" />} />
        <Route path="cycle" element={<CyclePage />} />
        <Route path="cycle/stats" element={<StatsPage />} />
        <Route path="pair" element={<PairPage />} />
        <Route path="join/:code" element={<PairPage />} />
      </Route>
    </Routes>
    </CoupleProvider>
    </CycleProvider>
    </ToastProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </BrowserRouter>
  );
}
