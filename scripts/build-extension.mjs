// Builds the Chrome extension into dist/extension/ and dist/misbaha-extension.zip.
// The popup is the same index.html as the website. Chrome extensions don't allow inline scripts,
// so each inline <script> is moved into its own file under js/.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "extension-src");
const dist = join(root, "dist");
const out = join(dist, "extension");

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(out, "js"), { recursive: true });

for (const f of ["fonts", "icons", "vendor", "audio", "quran"]) cpSync(join(root, f), join(out, f), { recursive: true });
cpSync(join(src, "icons"), join(out, "icons"), { recursive: true });
for (const f of ["background.js", "offscreen.html", "offscreen.js", "popup.css"]) cpSync(join(src, f), join(out, f));

// manifest version follows package.json
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
manifest.version = pkg.version;
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

let html = readFileSync(join(root, "index.html"), "utf8");
let n = 0;
html = html.replace(/<script>([\s\S]*?)<\/script>/g, (_, code) => {
  n++;
  writeFileSync(join(out, "js", `inline-${n}.js`), code.trim() + "\n");
  return `<script src="js/inline-${n}.js"></script>`;
});
html = html.replace(/\s*<link rel="manifest"[^>]*>/, "");
// New Tab page: the full-size app. Toolbar popup: the same page with popup sizing.
writeFileSync(join(out, "newtab.html"), html);
writeFileSync(join(out, "index.html"), html.replace("</head>", '<link rel="stylesheet" href="popup.css">\n</head>'));

execFileSync("zip", ["-qr", join(dist, "misbaha-extension.zip"), "."], { cwd: out });
console.log(`Extension built: dist/extension (${n} inline scripts moved), dist/misbaha-extension.zip, version ${pkg.version}`);
