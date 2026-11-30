# FanFlow

แอปของคู่รัก (PWA ภาษาไทย): จับคู่ด้วยโค้ด/QR · ปฏิทินร่วมหาเวลาว่างตรงกัน · นัดหมาย · กล่องบ่น · ข้อตกลง · ขอบคุณ · ติดตามรอบเดือน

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

One-time setup (console only):

1. **Web Push key.** Go to Firebase console → Project settings → Cloud Messaging → Web Push certificates → *Generate key pair*. Copy the public key and add it as the GitHub repo **variable** `FCM_VAPID_KEY` (Settings → Secrets and variables → Actions → Variables). The opt-in stays hidden until this is set.
2. **Sender credentials.** Go to Firebase console → Project settings → Service accounts → *Generate new private key*. Paste the whole JSON as the repo **secret** `FIREBASE_SERVICE_ACCOUNT`, then delete the downloaded file. Never commit it.
3. **Indexes and rules.** Run `firebase deploy --only firestore` (rules and the collection-group indexes in `firestore.indexes.json`), after CI's rules tests pass.
4. Run the *Notify* workflow once by hand (Actions → Notify → Run workflow) and check the log says `notes=… sent=…`.

iPhone: push works only after *Add to Home Screen* (iOS 16.4+). The settings screen explains this.
