// Copies the web app into www/, which Capacitor packages into the Android app.
// The same files are served as-is from the repo root by GitHub Pages.
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "www");
const FILES = ["index.html", "manifest.webmanifest", "sw.js", "fonts", "icons", "vendor", "audio", "quran"];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of FILES) cpSync(join(root, f), join(out, f), { recursive: true });
console.log(`Copied ${FILES.length} entries to www/`);
