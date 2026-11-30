import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './ui/AppShell';
import { PageHeader } from './ui/primitives';

const Placeholder = ({ title }: { title: string }) => <PageHeader title={title} sub="กำลังสร้าง" />;

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Placeholder title="หน้าหลัก" />} />
          <Route path="calendar" element={<Placeholder title="ปฏิทินของเรา" />} />
          <Route path="appointments" element={<Placeholder title="นัด" />} />
          <Route path="us" element={<Placeholder title="เรา" />} />
          <Route path="me" element={<Placeholder title="ฉัน" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
