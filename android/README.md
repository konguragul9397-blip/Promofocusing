# PromoFocus 3.0 — Native Android APK Source Project

This folder contains the native Android 10–16 (`minSdk = 29`, `targetSdk = 36`) APK wrapper built directly from the shared PromoFocus 3.0 web application (`dist/` -> `android/app/src/main/assets/public/`).

## 1. Sync Web Source Bundle Before Building

Run from the project root:

```bash
npm run android:prepare
```

This runs `vite build` and copies every file in `dist/` into `android/app/src/main/assets/public/`.

## 2. Build the Debug or Release APK

Open the `/android` folder in **Android Studio** (or use Gradle CLI with Android SDK 36 installed):

```bash
cd android
./gradlew assembleDebug      # Outputs app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease    # Outputs app/build/outputs/apk/release/app-release-unsigned.apk
```

## 3. Android 10–16 Capabilities & Honest Privilege Boundaries

- **Wall-Clock Background Focus Timer (`FocusTimerService`)**: Runs as a `specialUse` Foreground Service using persisted `endTimeMs` timestamps and `AlarmManager` completion alarms.
- **Calls & Emergency Access**: When Priority Do Not Disturb permission is granted, incoming phone calls, repeat callers, and alarms remain permitted while focus is active, and **Emergency Call / Dialer** opens `ACTION_DIAL` without cancelling the active timer.
- **Personal Phones vs. Enterprise Device Owner**: Standard personal Android 10–16 phones use **Android Screen Pinning (`startLockTask()`)**, Priority DND, and departure warnings; OS-wide unbreakable app locking across third-party apps is only available when `DevicePolicyManager.isDeviceOwnerApp()` is active on managed/Device Owner devices.
- **Preserved User Data Across Updates**: `localStorage` and WebView storage live inside the app's persistent Chromium data directory keyed by `https://appassets.androidplatform.net/`, preserving study history across APK upgrades.
