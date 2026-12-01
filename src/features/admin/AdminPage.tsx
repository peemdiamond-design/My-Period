import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { Chip, EmptyState, PageHeader } from '../../ui/primitives';
import { useIsAdmin } from './useIsAdmin';
import { OverviewTab } from './OverviewTab';
import { AnnounceTab } from './AnnounceTab';
import { FeedbackTab } from './FeedbackTab';
import { SupportTab } from './SupportTab';
import { SystemTab } from './SystemTab';

const TABS = [['overview', 'ภาพรวม'], ['announce', 'ประกาศ'], ['feedback', 'ความคิดเห็น'], ['support', 'ช่วยผู้ใช้'], ['system', 'ระบบ']] as const;
type Tab = (typeof TABS)[number][0];

export default function AdminPage({ isAdmin = useIsAdmin }: { isAdmin?: typeof useIsAdmin }) {
  const { user } = useAuth();
  const admin = isAdmin(user);
  const [tab, setTab] = useState<Tab>('overview');
  const back = <Link to="/me" aria-label="กลับ" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card"><ChevronLeft size={20} /></Link>;
  if (!user || !admin) return (<><PageHeader title="แอดมิน" right={back} /><EmptyState title="ไม่มีสิทธิ์" body="หน้านี้สำหรับแอดมินเท่านั้น" /></>);
  return (
    <>
      <PageHeader title="แอดมิน" sub="เห็นแค่ตัวเลขและสถานะ ไม่เห็นเนื้อหาของใคร" right={back} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {TABS.map(([k, l]) => <Chip key={k} selected={tab === k} onClick={() => setTab(k)} className="shrink-0">{l}</Chip>)}
      </div>
      {tab === 'overview' && <OverviewTab />}
      {tab === 'announce' && <AnnounceTab uid={user.uid} />}
      {tab === 'feedback' && <FeedbackTab />}
      {tab === 'support' && <SupportTab uid={user.uid} />}
      {tab === 'system' && <SystemTab />}
    </>
  );
}
