# Mood emoji ("ตอนนี้เรารู้สึก") — design

Approved in chat on 2026-12-04 after reviewing the clickable mockup (emoji version; a chibi version was tried first and dropped by the user).

## What and why
A card on Home under the together card. Each partner picks how they feel right now from 12 moods. Each mood shows an animated emoji, and an optional note of up to 40 characters can go with it. The partner sees the change live. Each mood has a default emoji that the person can swap ("แต่งเอง"). The user did not say why they want it; the working guess is that it lets the partner know how you are without having to ask.

## Decisions
- **Storage:** add `moods.{uid} = { m, e, note, at }` and a top-level `moodAt` to the couple doc. CoupleProvider already listens to that doc, so the change shows up in realtime at no extra read cost. Rules let each member write only their own key, using the same pattern as `names` and `photos`. Values are validated: `m` must be a known id, `e` is at most 16 characters, `note` at most 40.
- **Custom emoji:** each person's choices live on their own profile (`moodEmoji: { [moodId]: emoji }`). The chosen emoji is copied into the mood entry, so the partner always sees what the author picked.
- **Moods (12):** สดใส, รักนะ, คิดถึง, อยากกอด, ตื่นเต้น, หิว, ง่วง, เหนื่อย, เครียด, งอน, เศร้า, ยุ่งอยู่. Each has its own motion and particle effect. With `prefers-reduced-motion` nothing moves.
- **Stale moods:** after 24 hours a mood is shown faded with "เมื่อ X ที่แล้ว".
- **Push (Claude's call, user approved):** Notify sends "{name}รู้สึก{mood} {emoji}" to the partner.
  - The tag is `mood-{uid}`, so a newer mood replaces the older notification.
  - The note text is shown only when the recipient has the "details" setting on.
  - There is a new preference `mood` ("อารมณ์แฟน"), on by default.
  - Delivery can lag by up to the 10-minute Notify cycle.
- **Not in this round:** replying (for example "send a hug"), mood history, and adding new moods beyond the 12.

## Approaches considered
1. **Field on the couple doc (chosen).** Realtime comes free from the existing listener, and rules reuse the per-member map pattern.
2. **Separate `couples/{cid}/moods/{uid}` docs.** This needs another listener per device and gains nothing.
3. **Mood on the user's own profile.** The partner can't read another user's profile, so this does not work.
