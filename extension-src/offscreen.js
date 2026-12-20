// Hidden page that plays audio for the extension (service workers and closed popups can't).
// It plays the azan, and the Quran recitation so listening continues after the popup closes.
// Offscreen pages can only use chrome.runtime, so state goes out as messages; the background stores it.
const send = (m) => chrome.runtime.sendMessage(m).catch(() => {});

/* ---------- azan ---------- */
const azan = new Audio();
let azanOn = false;
function azanDone() {
  if (!azanOn) return;
  azanOn = false;
  send({ type: "azan-ended" });
  maybeIdle();
}
azan.addEventListener("ended", azanDone);
azan.addEventListener("error", azanDone);
function playAzan(src) {
  if (q.on) qPause(); // the azan takes over; the recitation stays paused until you resume it
  azanOn = true;
  azan.src = src;
  azan.currentTime = 0;
  azan.play().catch(azanDone);
}
function stopAzan() {
  azan.pause();
  azanDone();
}

/* ---------- Quran ---------- */
const q = { cur: null, on: false, a: null, pre: null, cfg: null, queue: null, rep: null, k: 0, load: 0 }; // queue: a Wird portion { id, list, i }; rep, k: see AyahPlayer.step
const starts = []; // starts[s] = global number of ayah 1 of surah s
function setCfg(m) {
  q.cfg = { reciter: m.reciter, br: m.br, ea: m.ea || null, mq: m.mq || null, counts: m.counts, titles: m.titles };
  let g = 1;
  m.counts.forEach((n, i) => { starts[i + 1] = g; g += n; });
}
const hasBism = (s) => s !== 1 && s !== 9;
const pad3 = (n) => String(n).padStart(3, "0");
// everyayah.com (Al-Husary Al-Mu'allim, Yasser Al-Dosari) names files SSSAAA.mp3; the Bismillah is 001001
const urlOf = (p) => q.cfg.ea
  ? `https://everyayah.com/data/${q.cfg.ea}/${p.v === 0 ? "001001" : pad3(p.s) + pad3(p.v)}.mp3`
  : `https://cdn.islamic.network/quran/audio/${q.cfg.br}/${q.cfg.reciter}/${p.v === 0 ? 1 : starts[p.s] + p.v - 1}.mp3`;
const nextOf = (p) => (p.v < q.cfg.counts[p.s - 1] ? { s: p.s, v: p.v + 1 } : p.s < 114 ? { s: p.s + 1, v: hasBism(p.s + 1) ? 0 : 1 } : null);
// what comes after the current ayah: { p, k }, or null at the end
const peek = () => {
  if (q.queue) { const p = q.queue.list[q.queue.i + 1]; return p ? { p, k: 0 } : null; }
  return AyahPlayer.step(q.cur, q.rep, q.k, q.cfg.counts[q.cur.s - 1], nextOf(q.cur));
};
// reciters with whole-surah recordings (cfg.mq) play a part of the surah file
const audioOf = (p) => (q.cfg.mq ? AyahPlayer.surahClip(q.cfg.mq, p) : new Audio(urlOf(p)));
const keyOf = (p) => `${p.s}:${p.v}|${q.cfg.reciter}`;

function state() {
  send(q.cur
    ? { type: "quran-state", s: q.cur.s, v: q.cur.v, playing: q.on, title: q.cfg.titles[q.cur.s - 1], reciter: q.cfg.reciter, queue: q.queue, k: q.k }
    : { type: "quran-state", stopped: true });
}
function playCur() {
  if (q.cfg.mq && q.cur.v === 0 && !AyahPlayer.hasOwnBism(q.cur.s)) q.cur = { s: q.cur.s, v: 1 };
  const k = keyOf(q.cur);
  const a = q.pre && q.pre.dataset.key === k ? q.pre : audioOf(q.cur);
  q.pre = null;
  if (q.a && q.a !== a) { q.a.onended = q.a.onerror = null; q.a.pause(); }
  q.a = a;
  a.dataset.key = k;
  a.onended = () => {
    if (a !== q.a) return;
    const n = peek();
    if (!n) { qStop(); return; }
    if (q.queue) q.queue.i++;
    q.cur = n.p; q.k = n.k;
    playCur();
  };
  a.onerror = () => { if (a === q.a) { q.on = false; state(); } };
  q.on = true;
  a.play().catch(() => { if (a === q.a) { q.on = false; state(); } });
  const n = peek();
  if (n && !q.cfg.mq) { q.pre = new Audio(urlOf(n.p)); q.pre.preload = "auto"; q.pre.dataset.key = keyOf(n.p); }
  state();
}
function start() {
  if (!q.cfg.mq) { playCur(); return; }
  // the ayah times have to be there first (read from the extension's own files)
  if (q.a) { q.a.onended = q.a.onerror = null; q.a.pause(); q.a = null; }
  const id = ++q.load;
  q.on = true;
  AyahPlayer.loadTimings()
    .then(() => { if (id === q.load && q.on && q.cur) playCur(); })
    .catch(() => { if (id === q.load) { q.on = false; state(); } });
}
function qPause() {
  if (q.a) q.a.pause();
  q.on = false;
  state();
}
function qStop() {
  if (q.a) { q.a.onended = q.a.onerror = null; q.a.pause(); }
  q.a = q.pre = null; q.cur = null; q.queue = null; q.on = false;
  state();
  maybeIdle();
}
function maybeIdle() {
  if (!azanOn && !q.cur) send({ type: "offscreen-idle" });
}

chrome.runtime.onMessage.addListener((m) => {
  if (!m || m.target !== "offscreen") return;
  if (m.type === "azan-play") playAzan(m.src);
  else if (m.type === "azan-stop") stopAzan();
  else if (m.type === "quran") {
    const same = q.a && q.cur && q.cfg && q.cur.s === m.s && q.cur.v === m.v && q.cfg.reciter === m.reciter
      && (q.queue ? q.queue.id : null) === (m.queue ? m.queue.id : null);
    if (m.cmd === "play" || (m.cmd === "resume" && !same)) {
      if (azanOn) stopAzan();
      setCfg(m);
      q.cur = { s: m.s, v: m.v };
      q.queue = m.queue || null;
      q.rep = m.rep || null; q.k = 0; q.load++;
      start();
    } else if (m.cmd === "resume") {
      if (azanOn) stopAzan();
      q.on = true;
      q.a.play().catch(() => { q.on = false; state(); });
      state();
    } else if (m.cmd === "pause") qPause();
    else if (m.cmd === "stop") qStop();
    else if (m.cmd === "repeat" && q.cur) { q.rep = m.rep || null; q.k = 0; q.pre = null; state(); }
  }
});
