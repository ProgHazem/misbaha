/* Misbaha extension background worker.
 * - Plays the azan at each prayer time while Chrome is running (an alarm, then audio in an offscreen page).
 * - Shows the time to the next prayer on the toolbar icon.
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

const fmtTime = (d) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
    await chrome.storage.local.set({ nextAzan: { t: +na.t, name: na.name, voice: VOICES.includes(P.voice) ? P.voice : "egypt" } });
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
  await chrome.action.setTitle({ title: `Misbaha · ${np.name} ${fmtTime(np.t)} · in ${left}` });
}

async function playAzan(n) {
  chrome.notifications.create("azan", {
    type: "basic",
    iconUrl: "icons/icon-192.png",
    title: n.name,
    message: `It's time for ${n.name} prayer.`,
    buttons: [{ title: "Stop azan" }],
    priority: 2,
  });
  const src = `audio/azan-${n.voice}.mp3`;
  if (await chrome.offscreen.hasDocument()) {
    chrome.runtime.sendMessage({ target: "offscreen", type: "play", src });
  } else {
    await chrome.offscreen.createDocument({
      url: `offscreen.html#${encodeURIComponent(src)}`,
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play the azan at prayer time.",
    });
  }
}

async function stopAzan() {
  chrome.notifications.clear("azan");
  if (await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument().catch(() => {});
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === "azan") {
    const { nextAzan } = await chrome.storage.local.get("nextAzan");
    if (nextAzan && Date.now() - nextAzan.t < LATE_LIMIT_MS) await playAzan(nextAzan);
    await refresh(Math.max(Date.now(), nextAzan ? nextAzan.t + 1000 : 0));
  } else if (a.name === "tick") {
    await badge();
    // safety net: if the azan alarm went missing (e.g. after sleep), set it again
    if (!(await chrome.alarms.get("azan"))) await refresh();
  }
});

chrome.notifications.onButtonClicked.addListener((id) => { if (id === "azan") stopAzan(); });
chrome.notifications.onClicked.addListener((id) => { if (id === "azan") stopAzan(); });
chrome.runtime.onMessage.addListener((m) => {
  if (!m || m.target === "offscreen") return;
  if (m.type === "stop-azan" || m.type === "azan-ended") stopAzan();
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.prayer) refresh(); });

function start() {
  chrome.alarms.create("tick", { periodInMinutes: 1 });
  refresh();
}
chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
