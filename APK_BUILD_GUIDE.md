# Project Pahad — Android APK Build Guide (Portrait + Landscape)

The native **Capacitor Android** project is already generated inside `/android` with:
- `android:screenOrientation="fullSensor"` (runs in **Portrait**, **Reverse Portrait**, **Landscape**, and **Reverse Landscape**)
- `android:configChanges` so rotating the phone never reloads the race
- `android:hardwareAccelerated="true"` for smooth Three.js WebGL rendering
- Responsive 3D camera FOV/zoom and safe-area HUD/pedal layouts for both orientations

> Note: This cloud preview container does not include Java / Android SDK / Gradle, so the `.apk` binary must be compiled via **GitHub Actions** (no PC required) or **Android Studio** on your computer.

## Option 1: Build APK Online with GitHub Actions (Recommended)
1. Push / sync this project to GitHub.
2. Open the repository on GitHub → click the **Actions** tab.
3. Select **Build Project Pahad Android APK** → click **Run workflow**.
4. Wait ~3–4 minutes → download **`project-pahad-debug-apk`** (`app-debug.apk`).
5. Transfer to your Android phone and install it.

## Option 2: Build APK Locally in Android Studio
```bash
npm install
npm run cap:sync
npm run cap:open:android
```
In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Option 3: Build APK via Terminal (with Android SDK + Java 21)
```bash
npm run cap:sync
cd android
./gradlew assembleDebug
```
Output APK:
`android/app/build/outputs/apk/debug/app-debug.apk`
