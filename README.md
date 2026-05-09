# SMS Forwarder

An Android app that intercepts incoming SMS messages and forwards them to a configured email address via Brevo. Built with React Native and native Kotlin modules.

## Target Device

- Samsung Galaxy S24 Ultra
- Android 16 (API 36) / One UI 8.0

## Features

- **SMS Forwarding** — Intercepts incoming SMS via BroadcastReceiver, queues and sends via Brevo
- **Foreground Service** — Persistent service survives screen-off, Doze mode, and app backgrounding
- **Auto-restart on Boot** — BOOT_COMPLETED receiver restarts the service after reboot
- **Periodic Heartbeat** — WorkManager sends scheduled heartbeat emails so you know the phone is alive
- **SMS Filters** — Forward all, whitelist (allow-only), or blacklist (block) by phone number
- **Offline Queue** — Messages queue locally when offline and retry when connectivity returns
- **Battery Optimization Guidance** — Prompts to disable Android + Samsung-specific battery restrictions

## Prerequisites

- **Node.js** >= 22.11.0
- **JDK 17** (bundled with Android Studio)
- **Android Studio** with Android SDK 36
- **Brevo account** with a verified sender and API key (scope: Send transactional emails)

## Environment Setup

```bash
# 1. Install Android Studio
brew install --cask android-studio

# 2. Add to ~/.zshrc
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/emulator"
export PATH="$PATH:$ANDROID_HOME/platform-tools"
export PATH="$PATH:$ANDROID_HOME/cmdline-tools/latest/bin"

# 3. Reload shell
source ~/.zshrc

# 4. Accept licenses
yes | sdkmanager --licenses

# 5. Install SDK components
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" \
  "system-images;android-36;google_apis;arm64-v8a" "emulator"

# 6. Create emulator
avdmanager create avd -n Pixel_8_API_36 \
  -k "system-images;android-36;google_apis;arm64-v8a" -d "pixel_8"
```

## Getting Started

```bash
# Install dependencies
npm install

# Start Metro bundler
npm start

# In a separate terminal, build and run on emulator
npm run android

# Run tests
npm test
```

## Testing

```bash
npm test              # Run all 42 tests
npx jest --watch      # Watch mode
npx jest --coverage   # With coverage report
```

## Project Structure

```
App.tsx                              # Root: permissions + screen routing
src/
  components/                        # StatusBadge, LogItem
  screens/                           # HomeScreen, SettingsScreen
  native/SmsForwarderModule.ts       # TypeScript bridge to Kotlin
  store/useAppStore.ts               # Zustand global state
  utils/formatters.ts                # timeAgo, truncate, isValidEmail
android/app/src/main/java/com/smsforwarder/
  SmsReceiver.kt                     # BroadcastReceiver for SMS_RECEIVED
  SmsForwarderService.kt             # Foreground service + queue processor
  BootReceiver.kt                    # Auto-restart on boot
  HeartbeatWorker.kt                 # WorkManager periodic heartbeat
  SmsForwarderModule.kt              # React Native native bridge
  SmsForwarderPackage.kt             # ReactPackage registration
```

## Configuration

On first launch, the app requests SMS and notification permissions, then navigate to Settings to configure:

1. **Brevo API Key** — from **SMTP & API → API keys** in your Brevo dashboard (scope: Send transactional emails)
2. **Sender Email** — must be a verified sender in Brevo (**Senders & IP → Senders**)
3. **Destination Email** — where forwarded SMS messages are sent
4. **Device Name** — identifies the phone in email subjects
5. **Heartbeat Interval** — 1h, 6h, 12h, or 24h
6. **SMS Filters** — all / whitelist / blacklist with phone numbers

## Samsung One UI Notes

After setup, manually add this app to:
**Settings > Battery > Background usage limits > Never sleeping apps**

This prevents Samsung's aggressive battery management from killing the foreground service.

## License

Private — not for redistribution.
