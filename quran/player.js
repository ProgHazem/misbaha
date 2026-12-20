// Shared by the app (index.html) and the extension's hidden audio page (extension-src/offscreen.js):
// playing one ayah out of a whole-surah recording, and what to recite next when repeat is on.
(() => {
  "use strict";
  let T = null, loading = null, sh = null; // sh: the surah recording in use { url, el, clip, endAt }

  // Start and end times for reciters who are only available as whole surahs (scripts/fetch-timings.mjs)
  function loadTimings() {
    if (T) return Promise.resolve(T);
    if (!loading) {
      loading = fetch("quran/timings-badr.json")
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then((d) => (T = d.s))
        .catch((e) => { loading = null; throw e; });
    }
    return loading;
  }
  // false when the Bismillah is part of ayah 1 in the recording (surahs 35, 58 and 64)
  const hasOwnBism = (s) => !T || T[s - 1][0] >= 0;

  // An object with the parts of <audio> the players use, for seconds from..to of a longer recording.
  // Ayahs that follow each other play on without a seek, so there is no gap between them.
  function clip(url, from, to) {
    const c = { dataset: {}, onended: null, onerror: null };
    let timer = 0, started = false, done = false;
    c.finish = () => {
      if (done || !sh || sh.clip !== c) return;
      done = true; clearTimeout(timer);
      const h = sh;
      h.endAt = to;
      if (c.onended) c.onended();
      if (h.clip === c) h.el.pause(); // nothing followed
    };
    c.tick = () => {
      clearTimeout(timer);
      if (done || !sh || sh.clip !== c || sh.el.paused || sh.el.seeking) return;
      const left = to - sh.el.currentTime;
      if (left <= 0.015) c.finish();
      else if (left < 1.2) timer = setTimeout(c.tick, left * 1000); // timeupdate alone is up to 250 ms late
    };
    c.play = () => {
      if (!sh || sh.url !== url) {
        if (sh) { sh.clip = null; sh.el.pause(); }
        const h = { url, el: new Audio(url), clip: null, endAt: null };
        for (const e of ["timeupdate", "seeked", "playing"]) h.el.addEventListener(e, () => { if (h.clip) h.clip.tick(); });
        h.el.addEventListener("ended", () => { if (h.clip) h.clip.finish(); });
        h.el.addEventListener("error", () => {
          const k = h.clip;
          if (sh === h) sh = null; // a later try starts afresh
          if (k && k.onerror) k.onerror();
        });
        sh = h;
      }
      const h = sh, el = h.el;
      h.clip = c;
      if (!started) {
        started = true;
        const follows = h.endAt !== null && !el.ended && from >= h.endAt - 0.005 && from - h.endAt < 2;
        h.endAt = null;
        if (!follows) {
          el.currentTime = from;
          if (el.readyState < 1) el.addEventListener("loadedmetadata", () => { if (h.clip === c && Math.abs(el.currentTime - from) > 0.2) el.currentTime = from; }, { once: true });
        }
      }
      return el.play().then(c.tick);
    };
    c.pause = () => { clearTimeout(timer); if (sh && sh.clip === c) sh.el.pause(); };
    Object.defineProperty(c, "paused", { get: () => !sh || sh.clip !== c || sh.el.paused });
    return c;
  }

  // folder: the reciter's surah files on mp3quran.net; needs loadTimings() first
  function surahClip(folder, p) {
    const t = T[p.s - 1], i = p.v * 2, next = t[i + 2];
    const to = next === undefined ? t[i + 1] + 600 : (t[i + 1] + next) / 2; // change over in the silence between ayahs
    return clip(`https://cdn.mp3quran.net/audio/${folder}/${String(p.s).padStart(3, "0")}.mp3`, t[i] / 1000, to / 1000);
  }

  // Repeat. rep: { mode: "off" | "ayah" | "range" | "surah", n: times (0 = without end), s, a, b: the range }.
  // k: repetitions finished so far. Returns the next { p, k }, or null to stop.
  const bismStart = (s) => (s === 1 || s === 9 ? 1 : 0);
  function step(cur, rep, k, count, natural) {
    const onward = (kk) => (natural ? { p: natural, k: kk } : null);
    const mode = rep ? rep.mode : "off", again = rep && (!rep.n || k + 1 < rep.n);
    if (mode === "ayah") {
      if (cur.v === 0) return onward(0);
      return again ? { p: { s: cur.s, v: cur.v }, k: k + 1 } : onward(0);
    }
    if (mode === "surah" || (mode === "range" && rep.s === cur.s)) {
      const a = mode === "surah" ? bismStart(cur.s) : rep.a, b = mode === "surah" ? count : rep.b;
      if (cur.v < a) return { p: { s: cur.s, v: a }, k };
      if (cur.v < b) return { p: { s: cur.s, v: cur.v + 1 }, k };
      return again ? { p: { s: cur.s, v: a }, k: k + 1 } : null;
    }
    return onward(0);
  }

  window.AyahPlayer = { loadTimings, hasOwnBism, surahClip, step };
})();
