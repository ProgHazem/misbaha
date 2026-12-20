# Chrome Web Store listing

Everything to paste into the developer dashboard (https://chrome.google.com/webstore/devconsole).
Package: `dist/misbaha-extension.zip` (run `npm run build:extension` first).

## Store listing tab

**Name** (from the manifest): Misbaha: Tasbih, Azan & Quran

**Summary** (from the manifest): Tasbih counter, daily azkar, prayer times with the azan, and the Quran with recitation.

**Category:** Lifestyle → Well-being

**Language:** English

**Description:**

```
Misbaha is a calm companion for daily worship, right in Chrome.

NEW TAB
Every new tab opens with an ayah of the Quran, a different one each time. Listen to it, show its translation or tafsir, bookmark it, or read the whole surah. The tasbih and the next prayer time are one click away, or make the tasbih your new tab in Settings.

TASBIH AND AZKAR
• Tap the beads to count. Pearls slide around the ring toward your target: 33, 34, 100 or your own number.
• SubhanAllah, Alhamdulillah, Allahu Akbar, Astaghfirullah, salawat and more, with Arabic, transliteration and meaning.
• Guided after-prayer, morning, evening, before-sleep and waking-up azkar that move on as you finish each one.
• Add your own dhikr. Undo, streaks, a 30-day history, and a daily goal with a progress ring.
• Back up everything to a file and restore it on another device.

PRAYER TIMES AND THE AZAN
• Prayer times for your city or your location, calculated on your computer.
• 12 calculation methods, including Egyptian General Authority, Umm al-Qura, Muslim World League and ISNA, plus Hanafi Asr.
• The azan plays at each prayer time while Chrome is open, even with Misbaha closed. Choose from five voices: Egypt, Makkah, Abdul-Basit Abdul-Samad, Mohamed Siddiq El-Minshawi and Aaqib Azeez.
• The toolbar icon counts down to the next prayer.
• Reminders for the morning azkar after Fajr, the evening azkar after Asr, Surat al-Kahf on Fridays, and suhoor in Ramadan.
• Friday mode: Surat al-Kahf with your progress, salawat, and the hour of answered du'a.
• Ramadan: countdowns to iftar and suhoor, the month's timetable for your city, and a suhoor reminder.
• The Qibla direction and distance to the Kaaba from your location.

THE QURAN
• The full Uthmani text of all 114 surahs (Tanzil), readable offline.
• A new ayah on every new tab.
• Listen to Abdul-Basit, Minshawi, Husary, Yasser Al-Dosari or Badr Al-Turki, or the Al-Husary teaching recitation. Each ayah is highlighted as it is recited, and listening continues when Misbaha is closed.
• Repeat an ayah, a range of ayahs or a whole surah as many times as you like, to help you memorise.
• Search surahs, continue where you left off, bookmark ayahs, and choose the text size.
• Show a translation under each ayah: Saheeh International (English) or Tafsir al-Muyassar (Arabic).

PRIVATE BY DESIGN
No account, no ads, no analytics. Your counts, settings and location stay on your device.

Also available as a website (proghazem.github.io/misbaha) and an Android app.
```

**Images** (all in this folder):

| Field | File |
| --- | --- |
| Store icon (128×128) | `icon-128.png` |
| Screenshots (1280×800), in this order | `screenshot-1-ayah-tab.png`, `screenshot-2-prayer-times.png`, `screenshot-3-azan.png`, `screenshot-4-quran.png`, `screenshot-5-popup.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |

**Official URL / Homepage:** https://proghazem.github.io/misbaha/
**Support URL:** https://github.com/ProgHazem/misbaha/issues

## Privacy practices tab

**Single purpose:**

```
Misbaha helps Muslims with daily worship: counting tasbih and azkar, knowing prayer times and hearing the azan, and reading and listening to the Quran.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| alarms | Plays the azan at each prayer time and updates the next-prayer countdown on the toolbar icon every minute. |
| notifications | Shows "It's time for … prayer" when the azan plays, with a button to stop it, and the reminders the user turns on: morning and evening azkar, Surat al-Kahf on Fridays, and suhoor in Ramadan. Clicking a reminder opens that page in Misbaha. |
| offscreen | Plays the azan and the Quran recitation audio while the popup and new tab are closed; the background service worker cannot play audio itself. |
| storage | Keeps the user's prayer settings (location, calculation method, azan voice) so the background worker can schedule the azan, and remembers which ayah is playing. |
| geolocation | Only when the user taps "Use my location": calculates prayer times for where they are. The location is never sent anywhere. |
| New tab override | Misbaha's main page replaces the new tab page: an ayah of the Quran (or the tasbih, as the user chooses), with the next prayer time, always one tab away. |

**Remote code:** No, I am not using remote code. (All scripts are in the package. Only Quran recitation audio is streamed, from cdn.islamic.network, everyayah.com and mp3quran.net.)

**Data usage:**
- Tick **Location** (used on the device to calculate prayer times; never transmitted).
- Tick all three certifications: not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

**Privacy policy URL:** https://proghazem.github.io/misbaha/privacy.html

## Distribution tab

- Visibility: **Public**
- Regions: **All regions**
- Pricing: **Free**

## Updating later

1. Bump `version` in `package.json` (the store rejects a repeated version).
2. `npm run build:extension`
3. Dashboard → the item → Package → Upload new package → `dist/misbaha-extension.zip` → Submit for review.
