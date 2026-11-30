# FanFlow: ตารางเรียน (course timetable)

## Why
Students (TU first, other universities too) enter a whole semester at once. The current "เพิ่มตาราง" form is not built for that:
- one time range per item, so a lecture and a lab of the same course are two entries;
- the end-of-term date has to be typed into every course;
- there is no per-course colour or label;
- nothing handles exam weeks or cancelled classes.

The user wants a page that looks like a university timetable. They fill it in once, then press one button to put every course into the shared calendar.

## Goals (all approved: "เอาหมดเลย")
1. **Semester.** Set start and end once; every course uses it. There is a TU preset, and other universities enter dates themselves.
2. **Course.**
   - Fields: code (optional), name, colour.
   - Many sessions per course. Each session has a weekday, start–end time, a room (optional) and a type (บรรยาย/แล็บ/อื่นๆ).
   - A "private" flag, so the partner sees only "ไม่ว่าง" (reuses the existing private-title mechanism).
3. **Timetable page.** Day chips จ–อา filter to one day. Each day lists its sessions sorted by time, plus "+ เพิ่มคาบ". A course list sits below.
4. **"ลงปฏิทินทั้งเทอม".** Creates or updates the calendar entries for every course in one go.
   - It is idempotent: running it again never duplicates.
   - Editing or deleting a course later updates or removes its calendar entries.
5. **Exam week / no-class days.** Pick a date range or single dates; every course skips them, so free time with the partner recalculates.
6. **Exam dates per course.** One-off entries on the calendar with the course colour. Optional reminder the day before through the existing push system, category "นัด/ตาราง".
7. **Next semester.** "เริ่มเทอมใหม่" copies the courses without dates, or starts empty. The old semester is archived and its calendar entries stay as history.
8. **Paste from reg.tu.ac.th.** Parse the pasted timetable text into courses, then show a review screen before saving. **Blocked until the user provides a real sample** with personal data removed. Ships last.

## Non-goals / anti-goals
- No scraping or logging in to any university system. Paste only.
- The partner never sees course names of private courses.
- No duplicate calendar entries, ever.

## Approaches
- **A (chosen, my call): courses are a template that generates normal busy items.**
  - Each session becomes one weekly busy item, tagged with `courseId` and `sessionId`.
  - The semester end is `repeat.until`; no-class days are `exceptions`.
  - Calendar, free-time, privacy rules, the partner view and notifications all work unchanged.
  - Cost: editing a course rewrites its items, which is a batch of at most about 10 docs.
- **B: courses as a separate occurrence source,** expanded in `useOccurrences` like appointments.
  - No generated docs.
  - But courses would have to live under the couple for the partner to see busy times. That means new rules, duplicated private-title handling, and changes to free-time and the notifier.
  - More surface for privacy bugs.
- **C: just improve the existing form** (multi-slot items and a term preset).
  - Cheapest.
  - But it doesn't give the timetable view the user asked for.

## Data
| Path | Owner | Contents |
|---|---|---|
| `users/{uid}/private/timetable` (owner-only) | owner | `{ semester: { label, start, end, offDays: string[] }, courses: { [courseId]: { code?, name, color, private, sessions: { [sessionId]: { day, start, end, room?, kind } }, exams: { [examId]: { date, start?, end?, note? } } } }, archived: [...] }` |
| `couples/{cid}/busy/{id}` (existing) | owner | gains `courseId`, `sessionId`, `color`. Rules unchanged, because extra fields are allowed and owner/private checks still apply. |
| Exams | owner | one-off busy items with `courseId` and `examId` |

Without a couple, the timetable still saves privately and syncs to the calendar after pairing. Today the calendar needs a couple; that limitation stays for the calendar but not for the timetable.

## UX notes (my calls)
- Default colours: eight accessible colours that read well in both themes.
- Times: a 30-minute step picker plus typing.
- TU slot presets as quick picks: 09:30–11:00, 11:00–12:30, 13:30–15:00, 15:00–16:30, and 3-hour blocks.
- The "ลงปฏิทินทั้งเทอม" button shows a diff summary ("เพิ่ม 6 · แก้ 2 · ลบ 1") before applying, then a toast with undo.
- Timetable entry point: Calendar header → "ตารางเรียน". It is not added to onboarding, which stays short.

## Left to the builder
TU semester preset dates must come from TU's official academic calendar; look them up when implementing and cite the source in code. Also: exact copy, and how the colour chip is drawn in calendar cells.

## Testing
- Pure functions get unit tests:
  - course → busy items;
  - diff of existing vs desired items;
  - off-days → exceptions;
  - next-semester copy;
  - reg-paste parser (once a sample exists).
- Rules tests: busy items with `courseId` pass the existing private/title rules.
- Screen tests: day filter, add session, sync diff.
