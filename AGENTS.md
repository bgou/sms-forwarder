# SMS Forwarder — Project Guide

- **Stack:** React Native 0.84.1 (TS), Kotlin native modules, Zustand, Brevo API v3, WorkManager, SharedPreferences JSON queue.
- **Target:** Samsung Galaxy S24 Ultra — Android 16 (API 36), One UI 8.0 (`arm64-v8a`). Always verify Android 16+ / One UI 8.0+ APIs, permissions, and background limits against developer.android.com.

## Commands
```bash
npm test            # Jest (native calls mocked in __tests__/setup.ts)
npx tsc --noEmit    # TypeScript type-check
npm start           # Metro bundler (local dev: JDK 17 + Android SDK 36)
npm run android     # Build and run locally on device/emulator
```

## Android 16 & One UI Notes
- Foreground service requires `foregroundServiceType="specialUse"` and `FOREGROUND_SERVICE_SPECIAL_USE`; runtime `POST_NOTIFICATIONS` required on Android 13+; `android:exported="true"` on BroadcastReceivers.
- Use WorkManager for periodic background tasks (survives Doze). On Samsung One UI, users must manually add the app to **Never sleeping apps**.

## Invariants & Gotchas
- **Email format (`SmsForwarderService.formatEmailBody`):** Start with the unmodified SMS body, followed by `\n\n---\n` and metadata (`From`, `Time`, `Device`). Use `buildString`, never `.trimMargin()` over SMS text (corrupts leading whitespace/`|`).
- **SMS queue (`SmsReceiver`, `SmsForwarderModule`):** Serialize entries with `JSONObject`/`JSONArray`, never hand-escaped JSON strings.
- **Native-stack forms (`HomeScreen`, `SettingsScreen`, `useAppStore`):** `HomeScreen` stays mounted under `SettingsScreen` and polls `loadData()` every 15s + on `onSmsReceived`. Guard initial `config` hydration with a ref (`hasHydratedConfigRef`), run mount-only native queries in `useEffect(..., [])`, keep `useAppStore.setConfig()` shallow-equality deduplicated, and set `keyboardShouldPersistTaps="handled"` on form `ScrollView`s.
- **Release CI (`.github/workflows/release.yml`, `android/app/build.gradle`):**
  - Runs on push to `main` (`paths-ignore: ['**.md']`) and `workflow_dispatch`; tests, builds `-PreactNativeArchitectures=arm64-v8a`, and publishes to GitHub Releases.
  - Signing secrets (`RELEASE_KEYSTORE_BASE64`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD`) live in GitHub Actions Secrets — **never replace the keystore** or in-place Android upgrades break.
  - CI sets monotonic `APP_VERSION_CODE=$((100 + GITHUB_RUN_NUMBER))` and `APP_VERSION_NAME="1.0.${GITHUB_RUN_NUMBER}"` (or manual input).
  - Do **not** use `android-actions/setup-android@v3` (fails on removed `tools` package); invoke preinstalled `sdkmanager` under `$ANDROID_HOME/cmdline-tools` directly.
- **In-app self-updater (`AppUpdater.kt`, `UpdateBanner.tsx`, `BootReceiver.kt`):** Checks GitHub Releases non-blockingly on launch (`versionCode` parsed from release notes with semver fallback), downloads via API asset URL dropping `Authorization` on CDN redirects, verifies SHA-256, and installs via `FileProvider` restricted to `cache/updates/` (`REQUEST_INSTALL_PACKAGES`). Private-repo auth uses Settings `githubToken` or optional CI secret `UPDATE_CHECK_TOKEN` (`BuildConfig.GITHUB_UPDATE_TOKEN`). `BootReceiver` listens to `MY_PACKAGE_REPLACED` to resume forwarding after updates.

## Conventions
- Add regression tests for UI state and store bug fixes.
- Commits: imperative summary line + concise bullet points.
