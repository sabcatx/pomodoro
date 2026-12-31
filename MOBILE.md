# Mobile Deployment (Android & iOS)

This app supports **two mobile deployment paths** from the exact same `dist/` web build produced by `npm run build:web`.

## 1. Progressive Web App (PWA) — Instant, no app store needed

Already automated via `.github/workflows/deploy-pages.yml`:

1. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Push to `main` (or run the workflow manually).
3. Open `https://sabcatx.github.io/pomodoro/` on your phone:
   - **Android (Chrome):** Menu (`⋮`) → **Install app** / **Add to Home screen**
   - **iOS (Safari):** Share → **Add to Home Screen**

Works offline after the first load, persists tasks/logs/settings in `localStorage`, and stores imported background images and local music files in IndexedDB.

## 2. Native Android & iOS via Capacitor (`.apk` / App Store)

`capacitor.config.json` is preconfigured to wrap `dist/`:

```bash
npm run build:web
npm install @capacitor/core @capacitor/cli
npx cap add android
npx cap add ios     # requires macOS + Xcode
npx cap sync
```

- **Android:** `npx cap open android` → build APK/AAB in Android Studio.
- **iOS:** `npx cap open ios` → archive & deploy in Xcode (requires macOS).
