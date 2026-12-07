// Downloads the translations shown under each ayah from Tanzil and writes quran/tr-<id>.json.
// Tanzil provides its translations for non-commercial use; credit is shown in the app.
// Usage: node scripts/fetch-translations.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TRANSLATIONS = [
  { id: "en.sahih", lang: "en", name: "Saheeh International", by: "Saheeh International" },
  { id: "ar.muyassar", lang: "ar", name: "التفسير الميسر", by: "مجمع الملك فهد لطباعة المصحف الشريف" },
];
const AYAHS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];

for (const t of TRANSLATIONS) {
  const res = await fetch(`https://tanzil.net/trans/?transID=${t.id}&type=txt-2`);
  if (!res.ok) throw new Error(`${t.id}: HTTP ${res.status}`);
  const s = AYAHS.map((n) => new Array(n).fill(null));
  for (const line of (await res.text()).split("\n")) {
    const m = /^(\d+)\|(\d+)\|(.*)$/.exec(line.trim());
    if (m) s[+m[1] - 1][+m[2] - 1] = m[3].trim();
  }
  const missing = s.flatMap((v, i) => v.map((x, j) => (x ? null : `${i + 1}:${j + 1}`))).filter(Boolean);
  if (missing.length) throw new Error(`${t.id}: missing ${missing.slice(0, 5).join(", ")}`);
  const out = { id: t.id, lang: t.lang, name: t.name, by: t.by, source: `Tanzil Project — https://tanzil.net/trans/${t.id} (non-commercial use)`, s };
  writeFileSync(join(root, "quran", `tr-${t.id}.json`), JSON.stringify(out));
  console.log(`quran/tr-${t.id}.json: ${s.flat().length} ayahs`);
}
