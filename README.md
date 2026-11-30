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
