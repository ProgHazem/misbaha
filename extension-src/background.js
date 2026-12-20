/* Misbaha extension background worker.
 * - Plays the azan at each prayer time while Chrome is running (an alarm, then audio in an offscreen page).
 * - Shows the time to the next prayer on the toolbar icon.
 * - Reminds of the morning azkar after Fajr and the evening azkar after Asr, if turned on.
 * Prayer settings come from the popup, which mirrors them into chrome.storage.local as "prayer".
 */
importScripts("vendor/adhan.min.js");

const PRAYERS = [["fajr", "Fajr"], ["dhuhr", "Dhuhr"], ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"]];
const VOICES = ["egypt", "makkah", "basit", "minshawi", "aaqib"];
const LATE_LIMIT_MS = 10 * 60 * 1000; // computer was asleep: skip an azan that is this late

async function settings() {
  const { prayer } = await chrome.storage.local.get("prayer");
  const ok = prayer && prayer.loc && Number.isFinite(prayer.loc.lat) && Number.isFinite(prayer.loc.lng);
  return ok ? prayer : null;
}

function timesFor(P, date) {
  const method = typeof adhan.CalculationMethod[P.method] === "function" ? P.method : "Egyptian";
  const params = adhan.CalculationMethod[method]();
  params.madhab = P.madhab === "hanafi" ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  const pt = new adhan.PrayerTimes(new adhan.Coordinates(P.loc.lat, P.loc.lng), date, params);
  return PRAYERS.map(([k, name]) => ({ k, name, t: pt[k] }));
}

function nextPrayer(P, after, onlyWithAzan) {
  for (let i = 0; i < 2; i++) {
    const d = new Date(after);
    d.setDate(d.getDate() + i);
    const hit = timesFor(P, d).find((p) => p.t > after && (!onlyWithAzan || (P.azan && P.azan[p.k])));
    if (hit) return hit;
  }
  return null;
}

// Azkar reminders. The popup mirrors the settings (prayer.remind) and the translated text (prayer.msg).
// [id, after, until, fixed delay in minutes (else the chosen one; negative = before), only on this weekday, only in Ramadan]
const REMINDERS = [["morning", "fajr", "sunrise"], ["evening", "asr", "maghrib"], ["kahf", "sunrise", "maghrib", 60, 5],
  ["suhoor", "fajr", null, -45, undefined, true]];
let hijriFmt = null;
// Ramadan by the Umm al-Qura calendar, shifted by the user's adjustment (prayer.hijriAdj), as in the app
function isRamadan(P, d) {
  try {
    if (!hijriFmt) hijriFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { month: "numeric" });
    const adj = [-1, 0, 1].includes(P.hijriAdj) ? P.hijriAdj : 0;
    return parseInt(hijriFmt.format(new Date(+d + adj * 86400000)), 10) === 9;
  } catch (e) { return false; }
}
const REMIND_LATE_MS = 30 * 60 * 1000;
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function nextReminder(P, after) {
  const R = P.remind;
  if (!R || ![15, 30, 60].includes(R.delay)) return null;
  const done = R.done || {};
  let best = null;
  for (let i = 0; i < 8; i++) { // a week ahead, for the Friday-only reminder
    const d = new Date(after);
    d.setDate(d.getDate() + i);
    const method = typeof adhan.CalculationMethod[P.method] === "function" ? P.method : "Egyptian";
    const params = adhan.CalculationMethod[method]();
    params.madhab = P.madhab === "hanafi" ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    const pt = new adhan.PrayerTimes(new adhan.Coordinates(P.loc.lat, P.loc.lng), d, params);
    for (const [id, from, until, fixed, day, ramadan] of REMINDERS) {
      if (!R[id] || (day !== undefined && d.getDay() !== day) || (ramadan && !isRamadan(P, d))) continue;
      const off = fixed || R.delay;
      // same rules as the app: before the prayer for suhoor; otherwise after it, ending 10 minutes before `until`
      const t = off < 0 ? +pt[from] + off * 60000 : Math.min(+pt[from] + off * 60000, +pt[until] - 10 * 60000);
      if ((off > 0 && t <= +pt[from]) || t <= +after || done[id] === dayKey(new Date(t))) continue;
      if (!best || t < best.t) best = { t, id };
    }
  }
  return best;
}

async function refreshReminder(afterMs = Date.now()) {
  await chrome.alarms.clear("remind");
  const P = await settings();
  const nr = P ? nextReminder(P, new Date(afterMs)) : null;
  if (nr) {
    await chrome.alarms.create("remind", { when: nr.t });
    await chrome.storage.local.set({ nextRemind: nr });
  } else {
    await chrome.storage.local.remove("nextRemind");
  }
}

async function showReminder(r) {
  const P = await settings();
  const m = (P && P.msg && P.msg[r.id]) || {};
  chrome.notifications.create(`remind-${r.id}`, {
    type: "basic",
    iconUrl: "icons/icon-192.png",
    title: m.title || ({ morning: "Morning azkar", evening: "Evening azkar", kahf: "Surat al-Kahf", suhoor: "Suhoor" })[r.id],
    message: m.text || ({ kahf: "It's Friday: time for Surat al-Kahf.", suhoor: "Time for suhoor, before Fajr." })[r.id] || `Time for the ${r.id} azkar.`,
    priority: 0,
  });
}

// The popup mirrors the azan words in the app's language as prayer.msg.azan; English is the fallback.
const azanMsg = (P) => (P && P.msg && P.msg.azan) || {};
const isAr = (P) => azanMsg(P).lang === "ar";
const fmtTime = (d, P) => d.toLocaleTimeString(isAr(P) ? "ar-EG" : [], { hour: "numeric", minute: "2-digit" });
function prayerName(P, n) {
  const names = azanMsg(P).names || {};
  const key = n.k === "dhuhr" && new Date(n.t).getDay() === 5 && names.jumuah ? "jumuah" : n.k;
  return names[key] || n.name;
}

async function refresh(afterMs = Date.now()) {
  await chrome.alarms.clear("azan");
  const P = await settings();
  if (!P) {
    await chrome.storage.local.remove("nextAzan");
    await chrome.action.setBadgeText({ text: "" });
    await chrome.action.setTitle({ title: "Misbaha" });
    return;
  }
  const na = nextPrayer(P, new Date(afterMs), true);
  if (na) {
    await chrome.alarms.create("azan", { when: +na.t });
    await chrome.storage.local.set({ nextAzan: { t: +na.t, k: na.k, name: prayerName(P, na), voice: VOICES.includes(P.voice) ? P.voice : "egypt" } });
  } else {
    await chrome.storage.local.remove("nextAzan");
  }
  await badge(P);
}

async function badge(P) {
  P = P || (await settings());
  if (!P) return;
  const np = nextPrayer(P, new Date(), false);
  if (!np) return;
  const mins = Math.max(1, Math.ceil((np.t - Date.now()) / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  await chrome.action.setBadgeBackgroundColor({ color: "#B08A55" });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
  await chrome.action.setBadgeText({ text: h ? `${h}h` : `${mins}m` });
  const left = h ? `${h}h ${String(m).padStart(2, "0")}m` : `${mins}m`;
  const title = isAr(P)
    ? `مسبحة · ${prayerName(P, np)} ${fmtTime(np.t, P)} · بعد ${h ? `${h.toLocaleString("ar-EG")} س ${m.toLocaleString("ar-EG")} د` : `${mins.toLocaleString("ar-EG")} د`}`
    : `Misbaha · ${prayerName(P, np)} ${fmtTime(np.t, P)} · in ${left}`;
  await chrome.action.setTitle({ title });
}

// One hidden offscreen page plays all audio: the azan and the Quran recitation.
let creating = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!creating) {
    creating = chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play the azan at prayer time and the Quran recitation.",
    }).finally(() => { creating = null; });
  }
  await creating;
}
const toOffscreen = (m) => chrome.runtime.sendMessage({ ...m, target: "offscreen" }).catch(() => {});

async function playAzan(n) {
  const a = azanMsg(await settings());
  chrome.notifications.create("azan", {
    type: "basic",
    iconUrl: "icons/icon-192.png",
    title: n.name,
    message: a.timeFor ? a.timeFor.replace("{p}", n.name) : `It's time for ${n.name} prayer.`,
    buttons: [{ title: a.stop || "Stop azan" }],
    priority: 2,
  });
  await ensureOffscreen();
  await toOffscreen({ type: "azan-play", src: `audio/azan-${n.voice}.mp3` });
}

async function stopAzan() {
  chrome.notifications.clear("azan");
  if (await chrome.offscreen.hasDocument()) await toOffscreen({ type: "azan-stop" });
}

// Quran commands come from the popup; the offscreen page reports what is playing.
async function quranCommand(m) {
  const has = await chrome.offscreen.hasDocument();
  if (!has && (m.cmd === "pause" || m.cmd === "stop" || m.cmd === "repeat")) {
    if (m.cmd === "stop") await chrome.storage.session.remove("quranNow");
    return;
  }
  await ensureOffscreen();
  await toOffscreen(m);
}
async function quranState(m) {
  if (m.stopped) await chrome.storage.session.remove("quranNow");
  else await chrome.storage.session.set({ quranNow: { s: m.s, v: m.v, playing: m.playing, title: m.title, reciter: m.reciter, queue: m.queue, k: m.k } });
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === "azan") {
    const { nextAzan } = await chrome.storage.local.get("nextAzan");
    const late = nextAzan ? Date.now() - nextAzan.t : Infinity;
    // play only at its time: not early (stale alarm), not long after (computer was asleep)
    if (late > -60000 && late < LATE_LIMIT_MS) await playAzan(nextAzan);
    await refresh(Math.max(Date.now(), nextAzan ? nextAzan.t + 1000 : 0));
  } else if (a.name === "remind") {
    const { nextRemind } = await chrome.storage.local.get("nextRemind");
    const late = nextRemind ? Date.now() - nextRemind.t : Infinity;
    if (late > -60000 && late < REMIND_LATE_MS) await showReminder(nextRemind);
    await refreshReminder(Math.max(Date.now(), nextRemind ? nextRemind.t + 1000 : 0));
  } else if (a.name === "tick") {
    await badge();
    // safety net: if an alarm went missing (e.g. after sleep), set it again
    if (!(await chrome.alarms.get("azan"))) await refresh();
    if (!(await chrome.alarms.get("remind"))) await refreshReminder();
  }
});

chrome.notifications.onButtonClicked.addListener((id) => { if (id === "azan") stopAzan(); });
chrome.notifications.onClicked.addListener((id) => {
  if (id === "azan") stopAzan();
  else if (id.startsWith("remind-")) {
    // open Misbaha in a tab on that azkar set
    chrome.notifications.clear(id);
    chrome.tabs.create({ url: chrome.runtime.getURL(`index.html#${id.slice(7)}`) });
  }
});
chrome.runtime.onMessage.addListener((m) => {
  if (!m || m.target === "offscreen") return;
  if (m.type === "stop-azan") stopAzan();
  else if (m.type === "azan-ended") chrome.notifications.clear("azan");
  else if (m.type === "offscreen-idle") chrome.offscreen.closeDocument().catch(() => {});
  else if (m.type === "quran") quranCommand(m);
  else if (m.type === "quran-state") quranState(m);
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.prayer) { refresh(); refreshReminder(); } });

function start() {
  chrome.alarms.create("tick", { periodInMinutes: 1 });
  refresh();
  refreshReminder();
}
chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
