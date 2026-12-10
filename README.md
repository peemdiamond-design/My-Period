# WeFlow (เดิมชื่อ FanFlow)

แอปของคู่รักและครอบครัว (PWA ภาษาไทย) ใช้หลายโหมดพร้อมกันได้
- **โหมดแฟน:** จับคู่ด้วยโค้ด/QR · ปฏิทินร่วมหาเวลาว่างตรงกัน · นัดหมาย · กล่องบ่น · ข้อตกลง · ขอบคุณ · อารมณ์ · ติดตามรอบเดือน (รอบเดือนแชร์ได้เฉพาะกับแฟน)
- **โหมดบ้าน (บ้านเรา):** ชวนสมาชิกด้วยโค้ด/QR · ปฏิทินบ้าน · นัดครอบครัวพร้อมตอบไป/ไม่ไป · งานบ้านหมุนเวียน · รายการซื้อของ · ถึงบ้านแล้ว · กติกาบ้าน · ข้อเสนอ · ขอบคุณ · วันสำคัญ · วันสอบของลูก (ถ้าลูกเปิดให้ดู)

Live: https://fanflow.peemcn25.dev · Firebase project: `my-period-d2e81`

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build
```

Signing in from localhost needs `http://localhost:<port>/*` in the browser API key's website restrictions
(Google Cloud Console → APIs & Services → Credentials → Browser key).

## Firestore rules

Rules live in `firestore.rules`; tests in `tests/rules` run against the emulator (needs Java 21 + firebase-tools):

```bash
npm run test:rules
firebase deploy --only firestore:rules --project my-period-d2e81
```

CI (`.github/workflows/ci.yml`) runs unit tests, build and rules tests on every push; the deploy workflow refuses to publish unless the rules suite passes.

**Deploy order:** run `npm run test:rules`, deploy the rules, then merge to `main` (the new client needs the new rules).

## Deploy

`.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages on every push to `main`
(Settings → Pages → Source: **GitHub Actions**). `public/CNAME` keeps the custom domain.

Design + plan: `docs/superpowers/specs/`, `docs/superpowers/plans/`.

## Phone notifications (Web Push)

Push works without a paid Firebase plan. The app registers an FCM token per device in `users/{uid}/private/push`. `.github/workflows/notify.yml` runs `scripts/notify.ts` every ~10 minutes; it looks for changes since its last run and sends data-only web pushes. `src/sw.ts` shows them.

Notification text is generic by default. Complaint text and anything about the cycle are never sent. Details live in `src/features/notify/events.ts`.

Setup (done 2026-11-30):

1. **Web Push key**: repo **variable** `FCM_VAPID_KEY` (public key from Firebase → Cloud Messaging → Web Push certificates).
2. **Sender credentials, keyless**: Google Cloud Workload Identity Federation. Pool `github`, provider `github-actions` (issuer `https://token.actions.githubusercontent.com`), with the condition `assertion.repository == 'peemdiamond-design/My-Period' && assertion.ref == 'refs/heads/main'`. That repo has *Workload Identity User* on `firebase-adminsdk-fbsvc@my-period-d2e81.iam.gserviceaccount.com`. No JSON key exists; don't create one.
3. **Indexes and rules**: `firebase deploy --only firestore` (deployed).
4. To test: Actions → Notify → Run workflow; the log shows `notes=… sent=…`.

Scheduled workflows pause after 60 days without repo activity; re-enable Notify in the Actions tab if that happens.

iPhone: push works only after *Add to Home Screen* (iOS 16.4+). The settings screen explains this.
