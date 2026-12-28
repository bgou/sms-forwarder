# SMS Forwarder — Agent Guide & Learnings

## Overview & Target Device
- **App:** Private Android SMS-to-email forwarder (React Native 0.84.1 + TypeScript + native Kotlin modules, Brevo Transactional Email API v3).
- **Target Device:** Samsung Galaxy S24 Ultra, Android 16 (API 36), One UI 8.0 (`arm64-v8a`).
- **Rule:** Always verify Android APIs, permissions, and background behaviors against official Android documentation (developer.android.com) for Android 16+ / One UI 8.0+.

## Architecture & Key Files
- **UI & Navigation:** `App.tsx`, `src/navigation/AppNavigator.tsx` (`@react-navigation/native-stack`), `src/screens/HomeScreen.tsx`, `src/screens/SettingsScreen.tsx`, `src/store/useAppStore.ts` (Zustand), `src/hooks/useConfirmSheet.tsx`.
- **Native Bridge & Services (`android/app/src/main/java/com/smsforwarder/`):**
  - `SmsReceiver.kt`: `SMS_RECEIVED` broadcast receiver with `goAsync()`, sender filtering, and SharedPreferences queue writes.
  - `SmsForwarderService.kt`: `specialUse` foreground service with partial wake lock, `AlarmManager` queue retries, and Brevo email delivery.
  - `BrevoClient.kt`: HTTP client for Brevo `POST /v3/smtp/email`.
  - `HeartbeatWorker.kt`: WorkManager periodic heartbeat.
  - `SmsForwarderModule.kt`: React Native native bridge methods.
- **CI/CD & Releases:** `.github/workflows/release.yml`, `android/app/build.gradle`.

## Key Engineering Learnings & Conventions

### 1. Email Formatting & SMS Queue Integrity
- **Message-first email format:** Forwarded emails must start immediately with the full, unmodified SMS body (so email notifications and inbox previews display the message/OTP first), followed by a `\n\n---\n` divider and metadata (`SMS Forwarded by SMS Forwarder`, `From`, `Time`, `Device`). See `SmsForwarderService.formatEmailBody()`.
- **Do not use `.trimMargin()` on user content:** Interpolating an SMS body inside a triple-quoted `.trimMargin()` string corrupts lines starting with `|` or leading whitespace. Use `buildString` instead.
- **Use `JSONObject`/`JSONArray` for queue persistence:** Never hand-build JSON strings for queued SMS messages in `SmsReceiver.kt` or `SmsForwarderModule.kt`; manual escaping breaks on `\`, `\r`, `\t`, and special characters.

### 2. React Navigation Native Stack & Form State
- **Background screens stay mounted:** `HomeScreen` stays mounted underneath `SettingsScreen` in React Navigation's native stack and runs a 15-second `setInterval(loadData, 15_000)` plus an `onSmsReceived` listener that updates Zustand state.
- **Never re-hydrate form inputs on store reference changes:** In `SettingsScreen` (and any future form screen), guard initial hydration from `config` with a ref (e.g., `hasHydratedConfigRef`) so background store refreshes cannot overwrite unsaved user edits. Keep mount-only native queries (`getFilterMode`, `getFilterList`, `isBatteryOptimizationDisabled`) in a separate `useEffect(..., [])`.
- **Deduplicate store updates:** `useAppStore.setConfig()` compares fields shallowly and preserves the existing object reference when values are unchanged, preventing unnecessary re-renders during background polling.
- **Keyboard ergonomics:** Always set `keyboardShouldPersistTaps="handled"` on form `ScrollView`s so switching fields or tapping buttons works on the first tap while the soft keyboard is open.

### 3. Android Release Signing, Versioning & CI Automation
- **Automated release pipeline (`.github/workflows/release.yml`):**
  - Triggers on pushes to `main` (with `paths-ignore: ['**.md']` so doc-only commits do not cut redundant releases) and on manual `workflow_dispatch` (with optional `version_name` input).
  - Runs `npm ci` and `npm test` before building.
  - Publishes signed APKs directly to GitHub Releases (`https://github.com/bgou/sms-forwarder/releases/latest`), compatible with direct phone download and Obtainium.
- **Persistent signing key (critical for in-place upgrades):**
  - Signing credentials live in GitHub Actions Secrets: `RELEASE_KEYSTORE_BASE64`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD`.
  - **Never regenerate or replace the keystore** unless intentionally requiring users to uninstall and lose app data; Android requires identical signing certificates for in-place upgrades.
  - `android/app/build.gradle` reads `APP_VERSION_CODE`, `APP_VERSION_NAME`, and `RELEASE_*` env vars with local fallbacks.
- **Monotonic versioning:** CI sets `APP_VERSION_CODE=$((100 + GITHUB_RUN_NUMBER))` and `APP_VERSION_NAME="1.0.${GITHUB_RUN_NUMBER}"` (unless overridden via `workflow_dispatch`), guaranteeing strictly increasing `versionCode` across every run.
- **ABI & build speed:** CI passes `-PreactNativeArchitectures=arm64-v8a` to keep APK size compact (~28 MB) and cut C++ (Reanimated/Worklets/Hermes) build time for modern 64-bit Android devices.
- **GitHub Actions Android SDK gotcha:** Do **not** use `android-actions/setup-android@v3` — it fails trying to install the removed legacy `tools` package. Instead, invoke the preinstalled `sdkmanager` under `$ANDROID_HOME/cmdline-tools` directly to accept licenses and install `platforms;android-36`, `build-tools;36.1.0`, and `ndk;27.1.12297006`.

## Testing & Verification
```bash
npm test              # Run Jest suite (44 tests across 7 suites)
npx tsc --noEmit      # TypeScript type-check
```
- All native module calls are mocked in `__tests__/setup.ts`.
- Add regression tests whenever fixing UI state or store bugs (e.g., simulating background store updates while editing forms).
- Remember to keep `CLAUDE.md` and `AGENTS.md` aligned when making architectural or workflow changes.

## Commit Conventions
- Imperative summary line + bullet points of what changed.
