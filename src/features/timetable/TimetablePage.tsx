import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, MapPin } from 'lucide-react';
import { shortThai, THAI_WEEKDAYS, THAI_WEEKDAYS_SHORT, today } from '../../lib/dates';
import { useAuth } from '../auth/AuthProvider';
import { useCouple } from '../couple/CoupleProvider';
import { busyRepo, useBusy } from '../calendar/busyRepo';
import { Button, Card, cx, EmptyState, PageHeader, Section, Sheet } from '../../ui/primitives';
import { useToast } from '../../ui/Toast';
import { CourseSheet, blankCourse, type CourseTarget } from './CourseSheet';
import { RegImportSheet } from './RegImportSheet';
import { SemesterSheet } from './SemesterSheet';
import { desiredBusy, KIND_TH, newId, nextSemester, planSync, sessionsOnDay, type Course, type Semester, type Timetable } from './model';
import { applySync, timetableRepo, useTimetable } from './timetableRepo';

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function TimetablePage() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const { timetable: tt, loaded } = useTimetable();
  const busy = useBusy();
  const toast = useToast();
  const [day, setDay] = useState(() => today().getDay());
  const [course, setCourse] = useState<CourseTarget>(null);
  const [semOpen, setSemOpen] = useState(false);
  const [confirmSync, setConfirmSync] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [suggestedLabel, setSuggestedLabel] = useState<string | undefined>();
  const [syncing, setSyncing] = useState(false);
  const plan = useMemo(() => (user ? planSync(busy, desiredBusy(tt, user.uid), user.uid, tt.semester?.id ?? null) : null), [busy, tt, user]);
  if (!user) return null;

  const save = (t: Timetable) => timetableRepo.save(user.uid, t).catch(() => toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'));
  const saveCourse = (id: string, c: Course) => { void save({ ...tt, courses: { ...tt.courses, [id]: c } }); setCourse(null); };
  const deleteCourse = (id: string) => { const courses = { ...tt.courses }; delete courses[id]; void save({ ...tt, courses }); setCourse(null); };
  const saveSemester = (s: Semester) => { void save({ ...tt, semester: s }); setSemOpen(false); };
  const importCourses = (courses: Record<string, Course>, semesterLabel?: string) => {
    void save({ ...tt, courses: { ...tt.courses, ...courses } });
    setSuggestedLabel(semesterLabel);
    setImportOpen(false);
    toast(`นำเข้า ${Object.keys(courses).length} วิชาแล้ว${tt.semester ? '' : ' · ตั้งวันเปิด–ปิดภาคก่อนลงปฏิทิน'}`);
    if (!tt.semester) setSemOpen(true);
  };
  const startNew = (keep: boolean) => { void save(nextSemester(tt, keep)); setSemOpen(false); toast('เริ่มเทอมใหม่แล้ว ตั้งวันของเทอมก่อนลงปฏิทิน'); };

  const todays = sessionsOnDay(tt, day);
  const courses = Object.entries(tt.courses).sort(([, a], [, b]) => (a.code || a.name).localeCompare(b.code || b.name));
  const changes = plan ? plan.add.length + plan.update.length + plan.remove.length : 0;

  async function runSync() {
    if (!plan || !couple) return;
    setSyncing(true);
    try {
      const r = await applySync(plan, { put: (id, item) => busyRepo.put(couple.id, id, item), remove: (id) => busyRepo.remove(couple.id, id, user!.uid) });
      toast(`ลงปฏิทินแล้ว · เพิ่ม ${r.added} · แก้ ${r.updated} · ลบ ${r.removed}`);
    } catch { toast('ลงปฏิทินไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    setSyncing(false); setConfirmSync(false);
  }

  const syncLabel = !couple ? 'จับคู่ก่อนถึงจะลงปฏิทินได้' : !tt.semester ? 'ตั้งค่าเทอมก่อนลงปฏิทิน' : 'ลงปฏิทินทั้งเทอม';

  return (
    <>
      <PageHeader title="ตารางเรียน" sub={tt.semester ? `${tt.semester.label} · ${shortThai(tt.semester.start)} – ${shortThai(tt.semester.end)}` : 'ยังไม่ได้ตั้งค่าเทอม'}
        right={<Link to="/calendar" aria-label="กลับไปปฏิทิน" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card"><ChevronLeft size={20} /></Link>} />

      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setSemOpen(true)}>{tt.semester ? 'ตั้งค่าเทอม' : 'ตั้งค่าเทอมก่อน'}</Button>
        <Button disabled={!couple || !tt.semester || syncing} onClick={() => { if (changes === 0) toast('ปฏิทินตรงกับตารางเรียนแล้ว'); else setConfirmSync(true); }}>{syncLabel}</Button>
      </div>

      <div className="flex justify-between gap-1" role="group" aria-label="เลือกวัน">
        {DAY_ORDER.map((d) => (
          <button key={d} aria-label={`วัน${THAI_WEEKDAYS[d]}`} aria-pressed={day === d} onClick={() => setDay(d)}
            className={cx('grid h-11 flex-1 place-items-center rounded-xl text-sm font-semibold transition', day === d ? 'bg-accent text-on-accent' : 'bg-card text-ink',
              sessionsOnDay(tt, d).length === 0 && day !== d && 'text-muted')}>
            {THAI_WEEKDAYS_SHORT[d]}
          </button>
        ))}
      </div>

      <section aria-label="คาบเรียนของวันที่เลือก" className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <h2 className="px-1 text-sm font-bold text-muted">วัน{THAI_WEEKDAYS[day]}</h2>
        {loaded && todays.length === 0 && <Card><p className="text-sm text-muted">ไม่มีเรียนวัน{THAI_WEEKDAYS[day]}</p></Card>}
        {todays.map(({ courseId, sessionId, course: c, session: s }) => (
          <button key={courseId + sessionId} onClick={() => setCourse({ id: courseId, course: c, isNew: false })}
            className="flex items-center gap-3 rounded-card border border-line bg-card p-3 text-left">
            <i className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
            <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">{s.start}–{s.end}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{c.code ? `${c.code} ` : ''}{c.name}</span>
              <span className="flex items-center gap-1 text-xs text-muted">{KIND_TH[s.kind]}{s.room && <><MapPin size={12} aria-hidden />{s.room}</>}{c.private && ' · ส่วนตัว'}</span>
            </span>
          </button>
        ))}
      </section>

      <Section title="วิชาของฉัน" action={<div className="flex gap-3">
        <button className="text-sm font-semibold text-accent" onClick={() => setImportOpen(true)}>วางจาก reg มธ.</button>
        <button className="text-sm font-semibold text-accent" onClick={() => setCourse({ id: newId(), course: blankCourse(day, Object.values(tt.courses).map((c) => c.color)), isNew: true })}>+ เพิ่มวิชา</button>
      </div>}>
        {courses.length === 0 ? (
          <EmptyState title="ยังไม่มีวิชา" body="เพิ่มวิชาเอง หรือ “วางจาก reg มธ.” แล้วกด “ลงปฏิทินทั้งเทอม” ทีเดียว" />
        ) : (
          <Card className="divide-y divide-line !p-0 overflow-hidden">
            {courses.map(([id, c]) => (
              <button key={id} onClick={() => setCourse({ id, course: c, isNew: false })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{c.code ? `${c.code} ` : ''}{c.name}</span>
                  <span className="block text-xs text-muted">{Object.values(c.sessions).map((s) => `${THAI_WEEKDAYS_SHORT[s.day]} ${s.start}`).join(' · ')}{Object.keys(c.exams).length ? ` · สอบ ${Object.keys(c.exams).length}` : ''}</span>
                </span>
                <span aria-hidden className="text-muted">›</span>
              </button>
            ))}
          </Card>
        )}
      </Section>

      <CourseSheet target={course} onClose={() => setCourse(null)} onSave={saveCourse} onDelete={deleteCourse} />
      <RegImportSheet open={importOpen} timetable={tt} onClose={() => setImportOpen(false)} onImport={importCourses} />
      <SemesterSheet open={semOpen} semester={tt.semester} suggestedLabel={suggestedLabel} onClose={() => setSemOpen(false)} onSave={saveSemester} onNewSemester={startNew} />
      <Sheet open={confirmSync} onClose={() => setConfirmSync(false)} title="ลงปฏิทินทั้งเทอม"
        footer={<><span className="flex-1" /><Button variant="ghost" onClick={() => setConfirmSync(false)}>ยกเลิก</Button><Button disabled={syncing} onClick={runSync}>{syncing ? 'กำลังลง…' : 'ยืนยัน'}</Button></>}>
        {plan && <p className="text-lg font-bold">เพิ่ม {plan.add.length} · แก้ {plan.update.length} · ลบ {plan.remove.length}</p>}
        <p className="text-sm text-muted">แต่ละคาบจะขึ้นในปฏิทินทุกสัปดาห์จนจบเทอม เว้นวันงดเรียน แฟนเห็นช่วงที่คุณไม่ว่าง (วิชาส่วนตัวขึ้นแค่ “ไม่ว่าง”)</p>
      </Sheet>
    </>
  );
}
