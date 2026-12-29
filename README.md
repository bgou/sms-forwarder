# SMS Forwarder

An Android app that intercepts incoming SMS messages and forwards them verbatim to a configured email address via Brevo. Built with React Native (TypeScript) and native Kotlin modules.

## Download & Updates

Download the latest signed `arm64-v8a` APK directly from [GitHub Releases](https://github.com/bgou/sms-forwarder/releases/latest).

Once installed, the app automatically checks GitHub Releases on launch (non-blocking) and lets you download and install updates in-place directly from the app. You can also check manually under **Settings → App Updates**.

## Features

- **Message-First SMS Forwarding** — Intercepts incoming SMS via BroadcastReceiver and emails the full, unmodified message at the top of the email (so OTPs and notifications are readable immediately), followed by sender/time/device metadata
- **Foreground Service** — Persistent `specialUse` foreground service survives screen-off, Doze mode, and app backgrounding
- **Auto-Restart** — Automatically resumes forwarding after device reboot (`BOOT_COMPLETED`) and app updates (`MY_PACKAGE_REPLACED`)
- **In-App Self-Updater** — Non-blocking launch update banner with live download progress, SHA-256 verification, and in-place installation
- **Periodic Heartbeat** — WorkManager sends scheduled heartbeat emails with battery level and queue status
- **SMS Filters** — Forward all, allow-list (whitelist), or block-list (blacklist) by phone number
- **Offline Queue** — Messages queue locally when offline and retry when connectivity returns
- **Battery Optimization Guidance** — Prompts to disable Android and Samsung One UI battery restrictions

## Compatibility

- Android 7.0+ (API 24+), targeting Android 16 (API 36)
- Verified on Samsung Galaxy S24 Ultra (Android 16 / One UI 8.0, `arm64-v8a`)

## Configuration

On first launch, grant SMS and notification permissions, then open **Settings** to configure:

1. **Brevo API Key** — from **SMTP & API → API keys** in your Brevo dashboard (scope: Send transactional emails)
2. **Destination Email** — where forwarded SMS messages are sent
3. **Sender Email** — must be a verified sender in Brevo (**Senders & IP → Senders**)
4. **Device Name** — identifies the phone in email sender/metadata
5. **Heartbeat Interval** — 1h, 6h, 12h, or 24h
6. **SMS Filters** — all / allow / block by phone number

## Samsung One UI Notes

After setup, manually add this app to:
**Settings → Battery → Background usage limits → Never sleeping apps**

This prevents Samsung's aggressive battery management from killing the foreground service.

## Development Setup

### Prerequisites
- **Node.js** >= 22.11.0
- **JDK 17**
- **Android Studio** (or standalone Android SDK with `platforms;android-36`, `build-tools;36.1.0`, `ndk;27.1.12297006`)

```bash
# Install dependencies
npm install

# Run tests and type-check
npm test
npx tsc --noEmit

# Start Metro bundler
npm start

# In a separate terminal, build and run on device/emulator
npm run android
```

### Signed Release Builds (Local)

Provide signing credentials via environment variables (never commit keystores):

```bash
RELEASE_STORE_FILE=/path/to/release.keystore \
RELEASE_STORE_PASSWORD=... \
RELEASE_KEY_ALIAS=... \
RELEASE_KEY_PASSWORD=... \
APP_VERSION_CODE=100 \
APP_VERSION_NAME=1.0.0 \
  ./android/gradlew -p android assembleRelease -PreactNativeArchitectures=arm64-v8a
```

## License

MIT — see [LICENSE](LICENSE).
