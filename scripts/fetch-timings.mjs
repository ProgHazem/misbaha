// Downloads the start and end time of every ayah in Badr Al-Turki's surah recordings from mp3quran.net
// and writes quran/timings-badr.json: s[surah - 1] = [start, end, start, end, …] in milliseconds,
// beginning with the Bismillah (ayah 0; -1, -1 when the recording has no separate one), then ayah 1, 2, …
// Run: node scripts/fetch-timings.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const READ = 254;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { chapters } = JSON.parse(readFileSync(join(root, "quran/quran.json"), "utf8"));
const s = [];
for (const c of chapters) {
  const r = await fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${c.n}&read=${READ}`);
  if (!r.ok) throw new Error(`surah ${c.n}: HTTP ${r.status}`);
  const by = new Map((await r.json()).map((x) => [x.ayah, x]));
  const row = by.has(0) ? [by.get(0).start_time, by.get(0).end_time] : [-1, -1];
  let last = row[1];
  for (let v = 1; v <= c.v.length; v++) {
    const t = by.get(v);
    if (!t || !(t.end_time > t.start_time) || t.start_time < last) throw new Error(`surah ${c.n} ayah ${v}: bad timing`);
    row.push(t.start_time, t.end_time);
    last = t.end_time;
  }
  s.push(row);
}
writeFileSync(join(root, "quran/timings-badr.json"), JSON.stringify({ source: "mp3quran.net", read: READ, s }) + "\n");
console.log(`quran/timings-badr.json: ${s.length} surahs, ${s.reduce((n, r) => n + r.length / 2 - 1, 0)} ayahs`);
