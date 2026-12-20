# Misbaha

A tasbih counter with after-prayer, morning, evening, before-sleep and waking-up azkar, prayer times with a choice of azan, and the Quran with recitation.

- **Web app:** https://proghazem.github.io/misbaha/ (installable, works offline)
- **Android app:** [misbaha.apk](https://github.com/ProgHazem/misbaha/releases/latest/download/misbaha.apk). It plays the azan at each prayer time even when the app is closed.
- **Chrome extension:** Misbaha as the New Tab page and a toolbar popup. Each new tab shows a random ayah (with translation, recitation, bookmark, and a link into the surah); Settings → New tab can make the tasbih the default instead. It plays the azan and Quran recitation while Chrome runs. Build with `npm run build:extension`; store listing material is in [`store/`](store/LISTING.md).
- **Privacy policy:** https://proghazem.github.io/misbaha/privacy.html

## Prayer times and azan

Prayer times are calculated on the device with [adhan-js](https://github.com/batoulapps/adhan-js). The default is the Egyptian General Authority of Survey method; it can be changed in the app.

- **Web:** the azan plays only while the page is open.
- **Android:** the app passes 30 days of prayer times to a native exact alarm (`AzanScheduler`). At each time `AzanReceiver` starts `AzanService`, which plays `res/raw/azan.mp3` on the alarm volume with a "Stop azan" notification, then arms the next alarm. The app sends the notification text in its language (Arabic or English) with each scheduled time. `BootReceiver` re-arms after a reboot or app update. Opening the app refreshes the 30 days.

Azan voices: Egypt, Makkah, Abdul-Basit Abdul-Samad, Mohamed Siddiq El-Minshawi and Aaqib Azeez (`audio/azan-*.mp3`, and `res/raw/azan_*.mp3` in the Android app).

## Qibla

The prayer-times sheet shows the Qibla once a location is set: the great-circle bearing to the Kaaba (21.4225° N, 39.8262° E) and the distance. On phones the dial turns with the compass (`deviceorientationabsolute` on Android, `webkitCompassHeading` on iPhone after a tap to allow it) and turns gold when you face the Qibla within 5°. Without a compass, as on a desktop, north is at the top.

## Daily goal

History → Daily goal (100, 300, 500, 1,000 or 3,000 a day) adds a progress ring to the Today tile, a goal line on the 30-day chart (days short of it are faded, with "Goal met on N days"), and "Today 120 / 1,000" on the main screen. Reaching it shows a message once a day.

## Backup and restore

Settings → Backup saves everything (counts and history, your azkar, prayer and reminder settings, bookmarks, Wird progress) to a `misbaha-backup-<date>.json` file, and restores it here or on another device. Restoring shows what the file contains and then replaces everything on the device.

- **Web:** a normal download, and a file picker to restore.
- **Android:** `AzanPlugin.saveFile` opens Android's "Save to" screen; the file picker restores.
- **Chrome extension:** the popup closes when a file dialog opens, so there the buttons open Misbaha in a tab first.

## Ramadan

From the evening before Ramadan until Maghrib on its last day, a Ramadan pill counts down to iftar (Maghrib) or the end of suhoor (Fajr). It opens a sheet with the day of Ramadan, today's suhoor and iftar times, the iftar du'a, the Laylat al-Qadr du'a in the last ten nights, and a timetable for the whole month in your city. Ramadan follows the Umm al-Qura calendar via `Intl`; a −1 / +1 day adjustment covers countries that start the month a day apart (it also shifts the Hijri date in the prayer sheet, and the extension uses it too). An optional suhoor reminder comes 45 minutes before Fajr on Ramadan days.

## Friday

On Fridays a Friday pill opens a sheet with Surat al-Kahf (progress today, from reading or listening, and a button to read or continue), salawat upon the Prophet ﷺ (opens the counter on salawat), and the hour of answered du'a (the last hour after Asr, with today's Maghrib time). Dhuhr is shown as Jumu'ah. An optional reminder for Al-Kahf comes an hour after sunrise on Fridays, and is skipped once the surah has been read that day.

## Azkar reminders

In Prayer times → Azkar reminders, turn on a reminder for the morning azkar (after Fajr) and the evening azkar (after Asr), 15, 30 or 60 minutes after the prayer, for Surat al-Kahf on Fridays, and for suhoor in Ramadan. A reminder never comes later than 10 minutes before sunrise or Maghrib, and it is skipped on a day the set is already finished. Tapping it opens that set.

- **Web:** shows only while the page is open (a notification when the tab is in the background and notifications are allowed).
- **Android:** reminders travel in the same alarm list as the azan (`kind: "reminder"`, with text already translated) and `ReminderNotifier` posts them on the "Azkar reminders" channel.
- **Chrome extension:** the background worker sets a `remind` alarm and shows a Chrome notification that opens Misbaha in a tab.

## Quran

- Text: the full Tanzil Uthmani text (6,236 ayahs) in `quran/quran.json`, bundled so reading works offline. The Bismillah at the start of each surah is shown as its own line; the text itself is not changed.
- Bookmarks: the bookmark button in the reader marks the ayah you tapped (or the one being recited, or the one at the top of the screen). Bookmarks are listed above the surahs, with the opening words of each ayah.
- Translation: a button in the reader shows Saheeh International (English) or Tafsir al-Muyassar (Arabic, King Fahd Quran Complex) under each ayah. Both come from Tanzil for non-commercial use, are generated by `node scripts/fetch-translations.mjs` into `quran/tr-*.json`, and load the first time they are turned on (then work offline).
- Recitation: streamed ayah by ayah from `cdn.islamic.network` (Abdul-Basit, Minshawi, Husary) and from `everyayah.com` (Al-Husary Al-Mu'allim, the teaching recitation, and Yasser Al-Dosari), so the playing ayah is highlighted. Badr Al-Turki is only available as whole surahs, from `mp3quran.net`: `quran/player.js` plays each ayah out of the surah file using `quran/timings-badr.json` (generated by `node scripts/fetch-timings.mjs`). Needs an internet connection.
- Repeat: the button beside Play repeats each ayah, a range of ayahs or the surah 2, 3, 5 or 10 times, or without end. The rules are in `AyahPlayer.step` (`quran/player.js`), shared by the app and the extension's hidden audio page.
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
- Quran recitations: streamed from [Al Quran Cloud](https://alquran.cloud)'s CDN (`cdn.islamic.network`), Al-Husary Al-Mu'allim and Yasser Al-Dosari from [EveryAyah](https://everyayah.com), and Badr Al-Turki from [MP3Quran](https://mp3quran.net), which also provides the ayah times.
- Azan voices for Egypt, Makkah, Abdul-Basit and Minshawi: supplied by the app owner.
- Fonts: Amiri, Amiri Quran and Jost (SIL Open Font License).
- Libraries: adhan-js (MIT), Capacitor (MIT).
