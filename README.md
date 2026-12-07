# Misbaha

A tasbih counter with after-prayer, morning, evening, before-sleep and waking-up azkar, prayer times with a choice of azan, and the Quran with recitation.

- **Web app:** https://proghazem.github.io/misbaha/ (installable, works offline)
- **Android app:** [misbaha.apk](https://github.com/ProgHazem/misbaha/releases/latest/download/misbaha.apk). It plays the azan at each prayer time even when the app is closed.
- **Chrome extension:** Misbaha as the New Tab page and a toolbar popup; plays the azan and Quran recitation while Chrome runs. Build with `npm run build:extension`; store listing material is in [`store/`](store/LISTING.md).
- **Privacy policy:** https://proghazem.github.io/misbaha/privacy.html

## Prayer times and azan

Prayer times are calculated on the device with [adhan-js](https://github.com/batoulapps/adhan-js). The default is the Egyptian General Authority of Survey method; it can be changed in the app.

- **Web:** the azan plays only while the page is open.
- **Android:** the app passes 30 days of prayer times to a native exact alarm (`AzanScheduler`). At each time `AzanReceiver` starts `AzanService`, which plays `res/raw/azan.mp3` on the alarm volume with a "Stop azan" notification, then arms the next alarm. `BootReceiver` re-arms after a reboot or app update. Opening the app refreshes the 30 days.

Azan voices: Egypt, Makkah, Abdul-Basit Abdul-Samad, Mohamed Siddiq El-Minshawi and Aaqib Azeez (`audio/azan-*.mp3`, and `res/raw/azan_*.mp3` in the Android app).

## Qibla

The prayer-times sheet shows the Qibla once a location is set: the great-circle bearing to the Kaaba (21.4225° N, 39.8262° E) and the distance. On phones the dial turns with the compass (`deviceorientationabsolute` on Android, `webkitCompassHeading` on iPhone after a tap to allow it) and turns gold when you face the Qibla within 5°. Without a compass, as on a desktop, north is at the top.

## Azkar reminders

In Prayer times → Azkar reminders, turn on a reminder for the morning azkar (after Fajr) and the evening azkar (after Asr), 15, 30 or 60 minutes after the prayer. A reminder never comes later than 10 minutes before sunrise or Maghrib, and it is skipped on a day the set is already finished. Tapping it opens that set.

- **Web:** shows only while the page is open (a notification when the tab is in the background and notifications are allowed).
- **Android:** reminders travel in the same alarm list as the azan (`kind: "reminder"`, with text already translated) and `ReminderNotifier` posts them on the "Azkar reminders" channel.
- **Chrome extension:** the background worker sets a `remind` alarm and shows a Chrome notification that opens Misbaha in a tab.

## Quran

- Text: the full Tanzil Uthmani text (6,236 ayahs) in `quran/quran.json`, bundled so reading works offline. The Bismillah at the start of each surah is shown as its own line; the text itself is not changed.
- Recitation: streamed ayah by ayah from `cdn.islamic.network` (Abdul-Basit, Minshawi, Husary, Alafasy) and from `everyayah.com` (Al-Husary Al-Mu'allim, the teaching recitation), so the playing ayah is highlighted. Needs an internet connection.
- Android: while recitation plays, `QuranService` keeps the app in the foreground so playback continues with the screen off, and shows a notification with a Pause button.

## Daily Wird (memorisation plan)

In the Quran screen, **Daily Wird** sets up a memorisation plan:

- **Goal:** Juz Amma (short surahs first), the whole Quran from Juz Amma or from Al-Baqarah, or one surah.
- **Daily amount:** about 3 lines, 5 lines, half a page or a page, and which days add new memorisation (other days are review only). The plan shows an estimated finish date.
- **Each day:** one new portion, the last 5 portions again, and a rotation through all older ones (each comes back within about a month). Portions marked "Needs work" come back daily until they are recited well.
- **Practice:** each ayah is recited 1, 3, 5 or 10 times, then the whole portion once. Text can be shown, reduced to the first word of each ayah, or hidden for recall.
- Portions are whole ayahs and follow surah boundaries. Progress is stored as memorised ayahs, so a missed day only delays the plan and a changed plan keeps everything already memorised.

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
- Quran text: [Tanzil Project](https://tanzil.net), Uthmani text, used verbatim under its [terms](https://tanzil.net/docs/text_license) (Creative Commons Attribution 3.0; changing the text is not allowed). The full Tanzil copyright notice is in `quran/quran.json` and shown in the app. Retrieved via the [quran-json](https://github.com/risan/quran-json) dataset, which confirms the Uthmani text is unmodified from Tanzil.
- Quran recitations: streamed from [Al Quran Cloud](https://alquran.cloud)'s CDN (`cdn.islamic.network`), and Al-Husary Al-Mu'allim from [EveryAyah](https://everyayah.com).
- Azan voices for Egypt, Makkah, Abdul-Basit and Minshawi: supplied by the app owner.
- Fonts: Amiri, Amiri Quran and Jost (SIL Open Font License).
- Libraries: adhan-js (MIT), Capacitor (MIT).
