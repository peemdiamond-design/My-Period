# ตารางเรียน (Timetable) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen: inline) to implement this plan task-by-task.

**Goal:** A semester timetable that people fill in once; one button syncs every course into the shared calendar as normal busy items.

**Architecture:**
- The timetable doc lives at `users/{uid}/private/timetable` and is owner-only.
- Pure functions turn it into the desired busy items, using deterministic IDs `crs_{courseId}_{sessionId}` and `exm_{courseId}_{examId}`.
- `planSync` diffs those against the existing items, and the sync applies the diff with `busyRepo.put`/`remove`.
- Calendar, free time, privacy and notifications keep working unchanged.

**Tech Stack:** React 18, TypeScript, Firestore, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-fanflow-timetable-design.md`

## Global Constraints
- Owner-only timetable doc. Busy items keep the existing rules: owner == me, and private items have `title == ''`.
- Sync is idempotent. Running it twice gives `{add:0, update:0, remove:0}`.
- Only items with a `courseId` are ever touched by sync. Hand-made busy items stay untouched.
- Thai UI copy. Weeks run Sunday–Saturday in the day chips (`THAI_WEEKDAYS_SHORT` order).
- TU semester preset dates come from TU's official academic calendar, cited in a code comment.

## Review Focus
1. A session whose end time is not after its start time must be refused in the form. Test in Task 3.
2. Off days outside the semester are ignored. A range given backwards (end before start) is normalized. Test in Task 1.
3. Deleting a course removes only its items. Hand-made busy items and the partner's items survive sync. Test in Task 1.
4. A private course: the partner never gets its title. Its busy items have `private: true` and the title goes through `splitForStorage`. Test in Task 1.
5. If the user has no couple yet, the timetable saves and the sync button explains that pairing comes first. Test in Task 3.

---

### Task 1: Timetable model (pure)
**Files:** Create `src/features/timetable/model.ts`. Test: `src/features/timetable/model.test.ts`.

**Interfaces (produces):**
```ts
type Session = { day: number; start: string; end: string; room?: string; kind: 'lecture'|'lab'|'other' };
type Exam = { date: string; start?: string; end?: string; note?: string };
type Course = { code?: string; name: string; color: string; private: boolean; sessions: Record<string, Session>; exams: Record<string, Exam> };
type Semester = { label: string; start: string; end: string; offDays: string[] }; // offDays: 'YYYY-MM-DD' or 'YYYY-MM-DD..YYYY-MM-DD'
type Timetable = { semester: Semester | null; courses: Record<string, Course>; archived: { semester: Semester; courses: Record<string, Course> }[] };
const COURSE_COLORS: string[];             // 8 hex colours
const TU_PRESETS: { label: string; start: string; end: string }[];
function offDayDates(s: Semester): string[];                      // expanded, in-semester, sorted, unique
function desiredBusy(t: Timetable, owner: string): Record<string, NewBusy>;   // NewBusy = Omit<BusyItem,'id'> & { courseId; sessionId?; examId?; color }
function planSync(existing: BusyItem[], desired: Record<string, NewBusy>, owner: string): { add: [string, NewBusy][]; update: [string, NewBusy][]; remove: string[] };
function nextSemester(t: Timetable, keepCourses: boolean): Timetable;        // archives current, clears semester
function newId(): string;
```

**Behaviour the tests pin down:**
- **Sessions.**
  - Each session becomes `{ owner, title: code ? `${code} ${name}` : name, private, date: first date ≥ semester.start on session.day, allDay:false, start, end, repeat:{freq:'weekly', days:[day], until: semester.end}, exceptions: offDayDates ∩ that weekday, courseId, sessionId, color }`.
  - Its ID is `crs_${courseId}_${sessionId}`.
- **Exams** become a one-off item with ID `exm_${courseId}_${examId}`, title `สอบ ${code||name}`. With no time it is `allDay:true`.
- **No semester** means `desiredBusy` returns `{}`.
- **planSync**:
  - ignores items without a `courseId` and items of other owners;
  - compares the fields the sync generates, so equal items are skipped;
  - removes this owner's course items that are no longer desired.
- **offDayDates** drops dates outside the semester and swaps a range given backwards.
- **Private course:** the item has `private:true` (the title is split later by `busyRepo`).

Steps:
1. Write the tests.
2. Run `npx vitest run src/features/timetable` and expect FAIL.
3. Implement.
4. Run again and expect PASS.
5. Commit `feat(timetable): model`.

### Task 2: Storage + sync
**Files:**
- Create `src/features/timetable/timetableRepo.ts`.
- Modify `src/features/calendar/busyRepo.ts`: add `put(cid, id, item)` (setDoc with fixed ID, plus private-title split) and keep `remove`.
- Modify `src/features/calendar/recurrence.ts`: `BusyItem` gains optional `courseId?`, `sessionId?`, `examId?`, `color?`.
- Test: `src/features/timetable/sync.test.ts`, which uses a fake repo.

**Interfaces:**
```ts
const EMPTY_TIMETABLE: Timetable;
const timetableRepo: { watch(uid, cb: (t: Timetable) => void): () => void; save(uid, t: Timetable): Promise<void> };
function useTimetable(): Timetable;
async function applySync(plan, deps: { put(id, item): Promise<unknown>; remove(id): Promise<unknown> }): Promise<{ added: number; updated: number; removed: number }>;
```

Test: `applySync` calls `put` for add and update, and `remove` for removals, then returns the counts.

Commit: `feat(timetable): storage and sync`.

### Task 3: Timetable page
**Files:**
- Create `src/features/timetable/TimetablePage.tsx`, `CourseSheet.tsx`, `SemesterSheet.tsx`.
- Modify `src/App.tsx`: route `/timetable`.
- Modify `src/features/calendar/CalendarPage.tsx`: header link "ตารางเรียน"; agenda bar uses `item.color` when present.
- Test: `src/features/timetable/TimetablePage.test.tsx`.

**UI:**
- Semester card: label and dates, "ตั้งค่าเทอม" (TU presets plus custom), off-days editor.
- Day chips อา–ส: the list of sessions on that day, sorted by start, each with a colour dot, code+name, room and kind. Tap opens the course.
- "+ เพิ่มวิชา".
- Course list.
- Sync button: shows the counts ("เพิ่ม n · แก้ n · ลบ n") in a confirm sheet, then applies, then a toast.
- "เริ่มเทอมใหม่" in the semester sheet.

**CourseSheet:**
- Fields: code, name, colour swatches, private switch.
- Sessions: day, start, end, room, kind; add/remove; TU slot quick picks.
- Exams: date and optional time; add/remove.
- Delete course.
- Validation: name is required, and each session's end must be after its start (error "เวลาจบต้องหลังเวลาเริ่ม").

**Tests:**
- The day filter shows only that day's sessions.
- An end before the start shows the error and nothing is saved.
- With no couple, the sync button text is "จับคู่ก่อนถึงจะลงปฏิทินได้" and is disabled.
- The sync confirm shows the counts computed by `planSync`.

Commit: `feat(timetable): page`.

### Task 4: Exam reminder + privacy copy + rules test
**Files:**
- Modify `src/features/notify/events.ts`: `examNote(item: { owner; title; private; examId?; date }, tomorrowKey): Note | null`. It goes to the owner, kind 'appts', title 'พรุ่งนี้มีสอบ', detail = title unless private.
- Modify `scripts/notify.ts`: daily, after 08:00 Bangkok, `collectionGroup('busy').where('date','==',tomorrow)`, filtered to `examId`; once per day, tracked in `examSent`.
- `firestore.indexes.json`: collection-group override for `busy.date`.
- `src/features/privacy/PrivacyPage.tsx`: mention the timetable and exam reminders.
- `tests/rules/rules.test.ts`: a busy item with `courseId`, `sessionId` and `color` is allowed for the owner; a private one with a title is rejected.

**Tests:**
- `examNote` → owner, generic for private courses, null without `examId`.

Commit: `feat(timetable): exam reminders, privacy copy, rules test`.

### Task 5 (blocked): Paste from reg.tu.ac.th
Wait for a real sample from the user. Not part of this branch.
