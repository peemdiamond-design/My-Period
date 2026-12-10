# Family mode (บ้านเรา) and personal schedules — design

The feature list was approved in chat on 2026-12-10. The user said "a" (approach A), "make it modes, keep the couple mode as it is, add a family mode", and then "handle everything, fix the rules too". Rename to WeFlow comes later and is not part of this work.

## Intent
- FanFlow is for couples today. The user wants families to use it too, and someone may belong to a couple and a family at the same time.
- Each mode has its own features, and the modes must not interfere with each other ("ไม่ตีกัน").
- The couple mode stays exactly as it is for users.

## Goals
- A person can be in **one couple and up to 3 families** at once and switch between them with a mode bar on Home.
- Personal data (timetable, busy times, mood) is stored **once per person** and every group they belong to sees the same thing (approach A). Nothing is copied per group.
- Family features:
  - home overview with everyone's mood, next family event, my chores and upcoming important dates
  - family availability across all members
  - family events with RSVP (ไป / ไม่ไป / ยังไม่แน่ใจ)
  - chores, optionally rotating
  - shopping list with a "ใครผ่านร้าน" ping
  - arrived / left home check-in (no location tracking)
  - important dates (birthdays, anniversaries) with countdown and reminders
  - house rules with votes
  - suggestion box, optionally anonymous and optionally scheduled
  - thanks board
  - a child's exams visible to the family if the child opts in
- Family push notifications come from the existing Notify job. Each family kind has its own setting, and messages are prefixed with "[บ้าน]".

## Non-goals (this round)
- Renaming to WeFlow, and new solo-only features (habits, weekly summary).
- Location tracking of any kind.
- A family cycle feature. Cycle sharing stays couple-only for now; the "share with family" switch is deferred.

## Anti-goals
- Couple-only content (complaints, agreements, couple thanks, couple appointments, cycle) must never appear in a family.
- A family member must never see the title of someone's private busy item.

## Approach (A — chosen)

| Option | Trade-off |
|---|---|
| **A. Personal store shared by viewer list (chosen)** | One write per change, always consistent. Rules need a viewer list the owner keeps current. |
| B. Copy personal data into every group | Simpler rules, but N writes and copies can drift apart, which is exactly the "ตีกัน" the user wants to avoid. |
| C. Separate app per mode | Can't be in several groups at once. Rejected. |

## Data model

### Personal (phase 1)
- `people/{uid}` = `{ viewers: string[] }`. Only the owner writes it. `viewers` is the union of the members of the owner's active couple and families, the owner excluded. The owner's client recomputes it whenever its groups change.
- `people/{uid}/busy/{id}` uses the same shape as today's `couples/{cid}/busy/{id}`. Private titles stay in `users/{uid}/private/busyTitles`.
  - The owner can read and write.
  - A viewer can read when `me() in get(people/uid).viewers`.
- **Migration:** on app open, if `users/{uid}.busyHome != 'people'`, the client:
  1. copies its own items from `couples/{cid}/busy` (owner == me) to `people/{uid}/busy` under the same ids
  2. deletes the old copies
  3. sets `busyHome: 'people'`
  It's idempotent, and old rules stay so a partner on an old build keeps working until it updates. Admin bumps `minBuild` after deploy so old PWAs reload.
- `useBusy(memberIds)` listens to `people/{m}/busy` for each member of the current mode.
- Solo users (no couple) can now use the timetable too. Before this, busy times required a couple.
- **Exam reminders:** Notify's `collectionGroup('busy')` covers both locations during the transition. Old copies are deleted by migration, so there are no duplicates.

### Families (phase 2+)
`families/{fid}` holds:
- `name` (1–40 characters) and `status` ('active' | 'ended')
- `members`: uids, at most 8
- `roles`: `{uid: 'admin'|'member'|'child'}`
- `names`, `photos`
- `moods`, `moodAt` (same shape as couples)
- `presence`: `{uid: {s: 'home'|'out', at}}`
- `createdBy`, `createdAt`

**Invites:** `familyInvites/{code}` = `{ fid, role, by, expiresAt }`, valid for 7 days, created by an admin. When someone joins with the code:
- they add only themselves to `members`, `roles`, `names` and `photos`, with `roles[me] == invite.role`
- the family must stay at 8 members or fewer
- the invite must be live

Subcollections, each readable by members, with writes as listed:

| Path | Fields | Who writes |
|---|---|---|
| `events/{id}` | title, date, start, end, place?, by, rsvp: {uid: 'yes'\|'no'\|'maybe'}, createdAt, updatedAt | creator edits or deletes; each member sets only their own rsvp key |
| `chores/{id}` | title, assignees: uid[], rotate: 'none'\|'daily'\|'weekly', startKey, doneLog: {dateKey: uid}, by, updatedAt | any member except child creates and edits; anyone marks done (adds only their own uid for a day) |
| `shopping/{id}` | text, by, done, doneBy?, createdAt | any member; done can be toggled by anyone |
| `pings/{id}` | kind 'shop', by, createdAt | any member creates; read-only after |
| `dates/{id}` | title, monthDay 'MM-DD', year?, kind 'birthday'\|'anniversary'\|'other', by | any member except child |
| `rules/{id}` | text, by, votes: uid[], status 'proposed'\|'active', updatedAt | proposer creates; members add only themselves to votes; becomes active when votes ≥ ceil(members/2) |
| `suggestions/{id}` | text, author? (absent if anonymous), deliverAt, createdAt | anyone creates; readable when deliverAt ≤ now or author == me; author may delete before delivery |
| `thanks/{id}` | from, to, text, createdAt | anyone creates their own |

- Admins can rename the family, change roles and remove members. Anyone can leave.
- A child can't create or edit chores, dates or rules, and can't invite anyone.
- **Exams:** a child's busy items with `kind: 'exam'` show in the family calendar (titles only if not private). Notify reminds family admins the evening before, but only if the child turned on `shareExamsWithFamily` on their profile.

## UI
- **Mode bar** on Home (and the top of family pages): `💕 แฟน` (if paired), `🏠 {family name}` for each family, and `＋ บ้าน`. The choice is saved per device.
- **Couple mode:** everything as today.
- **Family mode routes** under `/f/:fid`:
  - home `/f/:fid`
  - calendar and availability `/f/:fid/calendar`
  - events `/f/:fid/events`
  - chores `/f/:fid/chores`
  - shopping `/f/:fid/shopping`
  - board (rules, suggestions, thanks, dates) `/f/:fid/board`
  - settings and members `/f/:fid/settings`
- **Bottom nav in family mode:** หน้าหลัก · ปฏิทิน · งานบ้าน · ซื้อของ · ฉัน. Events and the board are reached from Home.
- **Family theme:** brick orange plus leaf green accents via a `.mode-family` class that overrides `--accent`, `--hero` and `--pill-*`, in both light and dark.
- **Mood card:** reused in family mode, showing all members. Picking a mood offers "ใช้กับทุกโหมด", which writes to every group I'm in.
- **Join:** `/fjoin/:code`.

## Notifications
New prefs, all on by default:
- `fEvents`: new event, RSVP changes to the creator, and a reminder the evening before
- `fChores`: assigned to you, plus a daily 08:00 list of today's chores
- `fShopping`: "ใครผ่านร้าน" ping
- `fPresence`: arrived / left
- `fDates`: 3 days before and on the day
- `fBoard`: new rule to vote on, suggestion delivered, thanks to you

Titles start with "[บ้าน]". Details are hidden unless `details` is on, and anonymous suggestions never reveal the author.

## Phasing (PRs)
1. Personal busy store, viewer lists, migration, rules and tests. The couple UX is unchanged.
2. Families: model, rules, invites and join, mode bar, theme, family home, members and settings, mood in families.
3. Family features: availability, events with RSVP, chores, shopping, presence, dates, rules, suggestions, thanks, exam sharing.
4. Family notifications in Notify, plus preference switches.

Phases 2–4 may land as one PR if review stays manageable.

## Left to the builder
- Exact copy and layout within the existing design system.
- How the Notify query windows work for each kind. Follow the existing `updatedAt` / `createdAt` / `deliverAt` pattern.

## As built (2026-12-10)
Differences from the plan above:
- **Subcollection names:** prefixed with `f` (`fevents`, `fchores`, `fshopping`, `fpings`, `fdates`, `frules`, `fsuggestions`, `fthanks`). The notifier's collection-group queries (`thanks`, `appointments`, ...) then never mix couple and family data.
- **Chore ticks:** written as `doneLog.{day}` plus `doneDay`, so rules can check that only that day changed and that it names the caller.
- **Invites:** reusable by anyone holding the code until they expire (7 days), or until the admin cancels them.
- **RSVP notes:** the creator gets "มีคนตอบนัด · ไป N คน", not who changed their answer, because the notifier can't see the diff.
- **Mood in families:** uses the existing "mood" switch, not a new one.
- **Deferred:**
  - a child's exam sharing to the family (`shareExamsWithFamily`)
  - per-family cycle sharing (later dropped: the cycle stays couple-only)
  - the child join approval step. An admin already chooses the child role when making the invite, which is the approval.
- **Known lag:** someone removed from a family can still read the remover's busy times until the remover's app next opens and rewrites `people/{uid}.viewers`. The same applies the other way round.

## Follow-up (2026-12-10, second round)
- **Last one out deletes the family.** The client deletes every `f*` subcollection and then the family doc. The rules allow this through `soleAdmin(fid)`: the only member is an admin. If deletion fails, the family is closed instead, as before.
- **Exam sharing per family:** stored in `families/{fid}.examShare.{uid}` and changed only by its owner. Exams appear on the family's Home, and the notifier tells the family's admins the evening before.
- **Cycle sharing stays couple-only.** The user decided this; it will not be added to families.
- **Admin edits:** admins can no longer change other members' `names`, `photos`, `moods`, `presence` or `examShare`. They can only remove those keys when removing a member.
- **Rename:** the app is now called **WeFlow** wherever users see a name. The domain and storage keys are unchanged.

## Pantry (ของในบ้าน), 2026-12-11
- **Data:** `families/{fid}/fpantry/{id}` = `{name, qty, unit, place, expiry?, low, by, updatedBy, createdAt, updatedAt}`. `place` is one of fridge, freezer, pantry, bath or other.
- **Where it lives:** a second tab, "ของในบ้าน", on the shopping page (`?tab=pantry`). The bottom nav stays at 5 tabs.
- **Who can do what:** everyone in the family can read, add and press −/+. Children can change only the quantity. Adults can edit details and delete.
- **Buying puts things away:** ticking an item bought on the shopping list opens a sheet, already filled from the item text ("นม 2 กล่อง") and the presets. Saving tops up the matching item; the earliest expiry among what is left is the one shown.
- **Low stock:** when −1 takes an item to its low level or below, it is added to the shopping list, unless the list already has it.
- **Morning notice (`fPantry`):** adults, not children, get one note listing what expires today or tomorrow, or expired up to 2 days ago.
- **Family Home:** shows a card for items that are expiring or running low.

- **Categories (2026-12-11):** each item has a `cat`: อาหารแห้ง, ของสด, เครื่องดื่ม, เครื่องปรุง, ขนม, ของใช้ในบ้าน, ของใช้ส่วนตัว, ยา or อื่นๆ. Presets fill it in, and items saved before this are guessed from their name. The pantry tab groups by category or by place, and remembers the choice on the device.
