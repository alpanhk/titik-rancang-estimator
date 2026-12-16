// Bundler HTML offline mandiri (Demo-Next.html) — pola sama dengan Arena-Next-Cek36/Arena-Next-Evaluasi:
// esbuild membundel AppShell (IIFE, minify) + PostCSS/Tailwind mengompilasi globals.css, keduanya di-inline
// ke satu berkas HTML tanpa aset eksternal (_next/ tidak dipakai), dibuka langsung dari disk (file://).
// esbuild/playwright-core dicari di node_modules lokal, lalu di ../GitHub-Estimator-R17/arena-src/node_modules
// (baca-saja; tidak menyalin modul). Pemakaian:
//   node tools/bundle-demo.mjs [--out Demo-Next.html] [--smoke] [--screenshot <path.png>]
// Status: bundler disiapkan & terverifikasi via probe; build final menunggu perintah pemilik.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const outPath = resolve(opt("--out", join(root, "Demo-Next.html")));
const smoke = args.includes("--smoke");
const screenshot = opt("--screenshot", join(tmpdir(), "estimator-next-demo.png"));

const sibling = resolve(root, "..", "GitHub-Estimator-R17", "arena-src", "node_modules");
function findPkg(pkg, sub) {
  for (const base of [join(root, "node_modules"), sibling]) {
    const p = join(base, pkg, sub);
    if (existsSync(p)) return p;
  }
  return null;
}
const esbuildPath = findPkg("esbuild", join("lib", "main.js"));
if (!esbuildPath) {
  console.error("[bundle:demo] esbuild tidak ditemukan di node_modules lokal maupun arena-src R17. Bundler BELUM siap.");
  process.exit(2);
}
const esbuild = await import(pathToFileURL(esbuildPath).href);
const esbuildPkg = JSON.parse(readFileSync(findPkg("esbuild", "package.json"), "utf8"));

const cssPath = join(root, "src", "app", "globals.css");
const cssResult = await postcss([tailwindcss()]).process(readFileSync(cssPath, "utf8"), { from: cssPath });
const css = cssResult.css;

const built = await esbuild.build({
  entryPoints: [join(root, "tools", "demo-entry.tsx")],
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: { "@": join(root, "src") },
  logLevel: "warning",
});
const jsFile = built.outputFiles.find((f) => f.path.endsWith(".js")) ?? built.outputFiles[0]; // tanpa outfile esbuild menamai "<stdout>"
if (!jsFile) throw new Error("esbuild tidak menghasilkan berkas JS.");
const js = jsFile.text.replace(/<\/script>/gi, "<\\/script>");
const cssSafe = css.replace(/<\/style>/gi, "<\\/style>");

const html = [
  "<!doctype html>",
  '<html lang="id"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  "<title>Estimator NEXT | Simulasi lokal</title>",
  "<!-- Dibangkitkan tools/bundle-demo.mjs (esbuild " + esbuildPkg.version + ") — satu berkas offline, tanpa server/database. Data contoh bersifat simulasi. -->",
  `<style>${cssSafe}</style></head>`,
  `<body><div id="root"></div><script>${js}<\/script></body></html>`,
].join("\n");
writeFileSync(outPath, html, "utf8");

const externalRefs = (html.match(/(?:src|href)\s*=\s*"https?:\/\//gi) || []).length;
const nextRefs = (html.match(/_next\//g) || []).length;
console.log(`[bundle:demo] esbuild=${esbuildPkg.version} sumber=${esbuildPath.includes("GitHub-Estimator-R17") ? "arena-src (baca-saja)" : "node_modules lokal"}`);
console.log(`[bundle:demo] tulis=${outPath} bytes=${Buffer.byteLength(html)} (css=${Buffer.byteLength(css)}, js=${Buffer.byteLength(js)})`);
console.log(`[bundle:demo] referensi eksternal src/href http=${externalRefs}, _next/=${nextRefs} (harus 0/0 untuk offline penuh)`);
if (externalRefs || nextRefs) {
  console.error("[bundle:demo] PERINGATAN: masih ada referensi eksternal — belum offline murni.");
  process.exit(3);
}

if (smoke) {
  // playwright-core dari arena-src mengekspos chromium lewat index.mjs.
  let chromium = null;
  const candidates = [
    join(root, "node_modules", "playwright-core"),
    join(sibling, "playwright-core"),
  ];
  for (const c of candidates) {
    if (!existsSync(c)) continue;
    try {
      const m = await import(pathToFileURL(join(c, "index.mjs")).href);
      chromium = m.chromium ?? m.default?.chromium;
      if (chromium) break;
    } catch { /* coba kandidat berikutnya */ }
  }
  if (!chromium) {
    console.error("[bundle:demo:smoke] playwright-core tidak dapat dimuat dari node_modules lokal/arena-src. Smoke dilewati (bundler tetap terverifikasi statis).");
    process.exit(0);
  }
  const exeCandidates = [
    process.env.PW_EXECUTABLE,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);
  const executablePath = exeCandidates.find((p) => existsSync(p)) || undefined;
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(pathToFileURL(outPath).href);
  await page.waitForSelector(".app", { timeout: 20000 });
  await page.screenshot({ path: screenshot });
  const total = await page.locator('[data-sb="total"] b').innerText().catch(() => "(tidak terbaca)");
  await browser.close();
  console.log(`[bundle:demo:smoke] PASS file:// termuat (.app terlihat), total statusbar=${total}, console errors=${errors.length}, screenshot=${screenshot}`);
  if (errors.length) { console.error(errors.join("\n")); process.exit(4); }
}
