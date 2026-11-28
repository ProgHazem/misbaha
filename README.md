# Misbaha

A tasbih counter with after-prayer, morning and evening azkar, prayer times and the azan.

- **Web app:** https://hazemsabika.github.io/misbaha/ (installable, works offline)
- **Android app:** [misbaha.apk](https://github.com/hazemsabika/misbaha/releases/latest/download/misbaha.apk). It plays the azan at each prayer time even when the app is closed.

## Prayer times and azan

Prayer times are calculated on the device with [adhan-js](https://github.com/batoulapps/adhan-js). The default is the Egyptian General Authority of Survey method; it can be changed in the app.

- **Web:** the azan plays only while the page is open.
- **Android:** the app passes 30 days of prayer times to a native exact alarm (`AzanScheduler`). At each time `AzanReceiver` starts `AzanService`, which plays `res/raw/azan.mp3` on the alarm volume with a "Stop azan" notification, then arms the next alarm. `BootReceiver` re-arms after a reboot or app update. Opening the app refreshes the 30 days.

## Building

```sh
npm install
npm run android:apk   # copies the web files to www/, syncs Capacitor, builds a debug APK
# output: android/app/build/outputs/apk/debug/app-debug.apk
```

Requires JDK 17 and the Android SDK. The web app is the repo root, served as-is by GitHub Pages.

When you change web files, bump `VERSION` in `sw.js` so installed web apps update.

## Credits

- Azan recording: "The Adhan – Muslim Call to Prayer", recited by Aaqib Azeez, uploaded by Atcovi to [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Used unmodified.
- Fonts: Amiri and Jost (SIL Open Font License).
- Libraries: adhan-js (MIT), Capacitor (MIT).
