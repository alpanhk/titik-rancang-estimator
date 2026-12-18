// Uji kontrak tahap N2: shell Tauri, konfigurasi offline, CSP, batas 4 perintah IPC,
// validasi path, adapter desktop.ts (mock window.__TAURI__), SHA-256 fallback, dan saveIndicator.
// Catatan jujur: uji ini TIDAK mengompilasi Rust (`cargo build`/`cargo test` dijalankan di Windows
// atau lingkungan yang memiliki toolchain Rust + WebView2).
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const nextRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(nextRoot, "..");
const tauriDir = join(nextRoot, "src-tauri");

// Bundle desktop.ts + store.ts (dengan shim react tipis agar saveIndicator dapat diuji langsung di Node)
const esbuild = await import(pathToFileURL(join(nextRoot, "node_modules", "esbuild", "lib", "main.js")).href);
const outDir = join(tmpdir(), `tr-next-n2-contract-${process.pid}`);
mkdirSync(outDir, { recursive: true });
process.on("exit", () => { try { rmSync(outDir, { recursive: true, force: true }); } catch { /* noop */ } });

const desktopBundle = join(outDir, "desktop.mjs");
await esbuild.build({
  entryPoints: [join(nextRoot, "src", "adapters", "desktop.ts")],
  outfile: desktopBundle,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});
const desktop = await import(pathToFileURL(desktopBundle).href);

const reactShim = join(outDir, "react-shim.mjs");
writeFileSync(
  reactShim,
  "export const useSyncExternalStore = (_s, g) => g(); export const useRef = (v) => ({ current: v }); export const useLayoutEffect = () => {}; export default {};\n",
  "utf8",
);
const storeBundle = join(outDir, "store.mjs");
await esbuild.build({
  entryPoints: [join(nextRoot, "src", "core", "store.ts")],
  outfile: storeBundle,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  alias: { react: reactShim },
  logLevel: "warning",
});
const store = await import(pathToFileURL(storeBundle).href);

const shaNode = (s) => createHash("sha256").update(s, "utf8").digest("hex");

test("N2-CFG-01: struktur next/src-tauri lengkap dan ikon identik dengan R17", () => {
  const required = [
    "Cargo.toml",
    "build.rs",
    "tauri.conf.json",
    "capabilities/default.json",
    "icons/icon.ico",
    "src/main.rs",
    "src/security.rs",
    "src/storage.rs",
  ];
  for (const rel of required) {
    assert.ok(existsSync(join(tauriDir, rel)), `Berkas wajib hilang: next/src-tauri/${rel}`);
  }
  const r17Icon = readFileSync(join(repoRoot, "studio", "src-tauri", "icons", "icon.ico"));
  const nextIcon = readFileSync(join(tauriDir, "icons", "icon.ico"));
  assert.ok(r17Icon.equals(nextIcon), "icon.ico harus salinan identik aset resmi repo R17");
});

test("N2-CFG-02: tauri.conf.json memakai identitas terpisah, ukuran 1310x840, min 970x640, bundle.active=false, CSP ketat", () => {
  const r17 = JSON.parse(readFileSync(join(repoRoot, "studio", "src-tauri", "tauri.conf.json"), "utf8"));
  const cfg = JSON.parse(readFileSync(join(tauriDir, "tauri.conf.json"), "utf8"));

  assert.notEqual(cfg.identifier, r17.identifier, "identifier tidak boleh menimpa Studio R17");
  assert.notEqual(cfg.productName, r17.productName, "productName tidak boleh menimpa Studio R17");
  assert.equal(cfg.identifier, "id.titikrancang.estimator.next");
  assert.equal(cfg.productName, "Titik Rancang Estimator NEXT");
  assert.equal(cfg.bundle.active, false, "bundle.active wajib false di N2");
  assert.equal(cfg.app.withGlobalTauri, true, "withGlobalTauri wajib true karena tidak memakai @tauri-apps/api");
  assert.equal(cfg.build.frontendDist, "../dist-desktop");
  assert.equal(cfg.build.devUrl, undefined, "tidak boleh ada devUrl jaringan");

  const w = cfg.app.windows[0];
  assert.equal(w.label, "main");
  assert.equal(w.width, 1310);
  assert.equal(w.height, 840);
  assert.equal(w.minWidth, 970);
  assert.equal(w.minHeight, 640);
  assert.equal(w.resizable, true);
  assert.equal(w.maximizable, true);
  assert.equal(w.minimizable, true);
  assert.equal(w.closable, true);
  assert.equal(w.decorations, true);
  assert.equal(w.fullscreen, false);

  const csp = cfg.app.security.csp;
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/, "script-src tidak boleh unsafe-inline");
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-eval'/, "script-src tidak boleh unsafe-eval");
  assert.match(csp, /connect-src ipc: http:\/\/ipc\.localhost/);
  assert.doesNotMatch(csp, /https?:\/\/(?!ipc\.localhost)/, "CSP tidak boleh mengizinkan origin eksternal");
});

test("N2-CFG-03: Cargo.toml tidak menarik engine R17, rusqlite, atau crate jaringan/updater", () => {
  const toml = readFileSync(join(tauriDir, "Cargo.toml"), "utf8");
  const stripped = toml.replace(/#[^\n]*/g, "");
  assert.match(stripped, /name\s*=\s*"tr_next_desktop"/);
  assert.match(stripped, /tauri\s*=\s*\{/);
  assert.match(stripped, /rfd\s*=/);
  assert.match(stripped, /sha2\s*=/);
  for (const forbidden of ["tr_estimator", "rusqlite", "reqwest", "ureq", "hyper", "tauri-plugin-updater", "tauri-plugin-http", "calamine", "rust_xlsxwriter"]) {
    assert.ok(!stripped.includes(forbidden), `Cargo.toml tidak boleh memuat dependensi terlarang N2: ${forbidden}`);
  }
});

test("N2-IPC-01: main.rs mendaftarkan tepat 4 perintah IPC tahap N2 dan menegaskan ukuran minimum jendela", () => {
  const mainRs = readFileSync(join(tauriDir, "src", "main.rs"), "utf8");
  const m = mainRs.match(/generate_handler!\[([\s\S]*?)\]/);
  assert.ok(m, "generate_handler! tidak ditemukan di main.rs");
  const cmds = m[1].split(",").map((s) => s.trim()).filter(Boolean);
  assert.deepEqual(cmds.sort(), ["next_ping", "next_project_pick", "next_project_read", "next_project_write_atomic"]);

  const fnCmds = [...mainRs.matchAll(/#\[tauri::command\]\s*(?:pub\s+)?(?:async\s+)?fn\s+([a-z0-9_]+)/g)].map((x) => x[1]).sort();
  assert.deepEqual(fnCmds, ["next_ping", "next_project_pick", "next_project_read", "next_project_write_atomic"]);

  for (const call of ["set_decorations(true)", "set_resizable(true)", "set_maximizable(true)", "set_minimizable(true)", "set_min_size(", "970.0, 640.0"]) {
    assert.ok(mainRs.includes(call), `main.rs harus menegaskan ulang ${call} di .setup()`);
  }
});

test("N2-SEC-01: security.rs & storage.rs bebas fungsi jaringan, unsafe, dan memuat verifikasi baca-balik", () => {
  const sec = readFileSync(join(tauriDir, "src", "security.rs"), "utf8");
  const stg = readFileSync(join(tauriDir, "src", "storage.rs"), "utf8");
  const mainRs = readFileSync(join(tauriDir, "src", "main.rs"), "utf8");
  const secCode = sec.replace(/\/\/[^\n]*/g, "");
  assert.ok(!secCode.includes("validate_public_https_csv_url"), "validate_public_https_csv_url dilarang di N2");
  assert.ok(!secCode.includes("http"), "security.rs tidak boleh memuat kode http");
  assert.ok(!/\bunsafe\b/.test(sec + stg + mainRs), "Kode Rust N2 tidak boleh memakai unsafe");
  assert.ok(stg.includes("create_new(true)"), "Tulis atomik harus memakai berkas sementara unik create_new(true)");
  assert.ok(stg.includes("sync_all()"), "Tulis atomik harus memanggil sync_all() (fsync)");
  assert.ok(stg.includes("fs::rename(&tmp_path, path)"), "Tulis atomik harus mengganti target dengan fs::rename");
  assert.ok(stg.includes("fs::read(path)"), "Tulis atomik harus membaca kembali target untuk verifikasi SHA-256");
  assert.ok(stg.includes("MAX_SCHEMA: u64 = 7"), "storage.rs harus menerima skema 7 (Multi-RAB) sebagai maksimum");
  assert.ok(stg.includes("MULTI_SCHEMA: u64 = 7"), "storage.rs harus mengenal skema khusus multi 7");
  assert.match(stg, /f > MAX_SCHEMA as f64/, "skema masa depan (> maksimum) tetap ditolak, bukan diterima buta");
  assert.match(stg, /multiRab/, "validasi skema 7 harus memeriksa amplop multiRab, bukan sekadar menaikkan batas");
  // Pastikan braces/parentheses seimbang (mengabaikan komentar & string literal / raw string)
  const stripRustLiterals = (s) =>
    s
      .replace(/\/\/[^\n]*/g, "")
      .replace(/r#"[\s\S]*?"#/g, '""')
      .replace(/r"[^"]*"/g, '""')
      .replace(/'(?:\\.|[^'\\])'/g, "''")
      .replace(/"(?:\\.|[^"\\])*"/g, '""');
  for (const [name, src] of [["main.rs", mainRs], ["security.rs", sec], ["storage.rs", stg]]) {
    const clean = stripRustLiterals(src);
    let b = 0, p = 0;
    for (const ch of clean) {
      if (ch === "{") b++; else if (ch === "}") b--;
      if (ch === "(") p++; else if (ch === ")") p--;
    }
    assert.equal(b, 0, `${name}: kurung kurawal tidak seimbang (${b})`);
    assert.equal(p, 0, `${name}: tanda kurung tidak seimbang (${p})`);
  }
});

test("N2-T01: tools/ bebas fallback GitHub-Estimator-R17 dan dist-desktop offline bersih tanpa inline script", () => {
  for (const tool of ["bundle-demo.mjs", "run-domain-tests.mjs"]) {
    const src = readFileSync(join(nextRoot, "tools", tool), "utf8");
    assert.ok(!src.includes("GitHub-Estimator-R17"), `${tool} tidak boleh merujuk folder saudara GitHub-Estimator-R17`);
  }
  const distDir = join(nextRoot, "dist-desktop");
  if (existsSync(distDir)) {
    const html = readFileSync(join(distDir, "index.html"), "utf8");
    const css = readFileSync(join(distDir, "app.css"), "utf8");
    const js = readFileSync(join(distDir, "app.js"), "utf8");
    assert.ok(html.includes('<script src="./app.js" defer></script>'), "dist-desktop/index.html harus memuat app.js eksternal lokal");
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, "dist-desktop/index.html tidak boleh punya inline <script> (CSP script-src 'self')");
    for (const blob of [html, css, js]) {
      assert.equal((blob.match(/(?:src|href)\s*=\s*"https?:\/\//gi) || []).length, 0);
      assert.equal((blob.match(/_next\//g) || []).length, 0);
    }
  }
});

test("N2-SHA-01: sha256Hex adapter cocok dengan Node crypto (termasuk jalur fallback JS murni)", async () => {
  for (const sample of ["", "abc", '{"schema":6,"project":{"items":[]}}', "Beton K-250 · Rp 1.250.000 — m³".repeat(20)]) {
    assert.equal(await desktop.sha256Hex(sample), shaNode(sample));
  }
  // Uji paksa fallback tanpa globalThis.crypto.subtle
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
  try {
    assert.equal(await desktop.sha256Hex("abc"), shaNode("abc"));
    assert.equal(await desktop.sha256Hex("proyek-uji-fallback-12345"), shaNode("proyek-uji-fallback-12345"));
  } finally {
    if (origDesc) Object.defineProperty(globalThis, "crypto", origDesc);
  }
});

test("N2-T05: hasValidPathShape menolak relatif, .exe, NUL, spasi tepi, dan '..'", () => {
  assert.equal(desktop.hasValidPathShape("C:\\QA\\Proyek.trnext.json"), true);
  assert.equal(desktop.hasValidPathShape("/tmp/Proyek.trnext.json"), true);
  assert.equal(desktop.hasValidPathShape("Proyek.trnext.json"), false);
  assert.equal(desktop.hasValidPathShape("C:\\QA\\jahat.exe"), false);
  assert.equal(desktop.hasValidPathShape("C:\\QA\\Proyek.tre3"), false);
  assert.equal(desktop.hasValidPathShape("C:\\QA\\a\0.json"), false);
  assert.equal(desktop.hasValidPathShape(" C:\\QA\\a.json"), false);
  assert.equal(desktop.hasValidPathShape("C:\\QA\\a.json "), false);
  assert.equal(desktop.hasValidPathShape("C:\\QA\\..\\a.json"), false);
  assert.equal(desktop.hasValidPathShape(""), false);
});

test("N2-ADP-01: adapter desktop.ts browser fallback & mock Tauri atomik / batal / gagal / schema-99", async () => {
  const origWin = globalThis.window;
  try {
    delete globalThis.window;
    assert.equal(desktop.isDesktop(), false);
    assert.equal((await desktop.desktopPing()).status, "unavailable");

    const workDir = join(outDir, "fs");
    mkdirSync(workDir, { recursive: true });
    let nextPick = { cancelled: false, path: join(workDir, "uji.trnext.json") };
    let corruptReadback = false;

    const mockInvoke = async (cmd, args = {}) => {
      if (cmd === "next_ping") return { shell: "tr_next_desktop", shellVersion: "0.2.0", adapterVersion: 1, schemaMax: 7, platform: "win32", offline: true };
      if (cmd === "next_project_pick") return nextPick;
      if (cmd === "next_project_write_atomic") {
        const parsed = JSON.parse(args.content);
        // Kontrak skema: 6 = tunggal, 7 = multi (wajib multiRab); > 7 = masa depan ditolak.
        if (typeof parsed.schema === "number") {
          if (parsed.schema > 7) throw "Versi skema lebih baru";
          if (parsed.schema === 7 && !parsed.project?.multiRab) throw "Skema 7 wajib berisi multiRab";
          if (parsed.schema < 7 && parsed.project?.multiRab) throw "Data multiRab hanya pada skema 7";
        }
        const hash = shaNode(args.content);
        if (args.expectedSha256 && args.expectedSha256 !== hash) throw "Checksum tidak cocok";
        const tmp = `${args.path}.tmp.${Date.now()}`;
        writeFileSync(tmp, args.content, "utf8");
        renameSync(tmp, args.path);
        return { path: args.path, bytes: Buffer.byteLength(args.content), sha256: corruptReadback ? "deadbeef" : shaNode(readFileSync(args.path, "utf8")), savedAtMs: 1700000000000 };
      }
      if (cmd === "next_project_read") {
        const content = readFileSync(args.path, "utf8");
        return { path: args.path, content, bytes: Buffer.byteLength(content), sha256: shaNode(content) };
      }
      throw `Perintah tidak dikenal: ${cmd}`;
    };

    globalThis.window = { __TAURI__: { core: { invoke: mockInvoke } } };
    assert.equal(desktop.isDesktop(), true);

    const ping = await desktop.desktopPing();
    assert.equal(ping.status, "ok");
    assert.equal(ping.info.adapterVersion, 1);

    // Batal dialog (N2-T06)
    nextPick = { cancelled: true, path: null };
    const cancelled = await desktop.pickProjectFile("save", "Uji.trnext.json");
    assert.equal(cancelled.status, "cancelled");
    assert.equal(readdirSync(workDir).length, 0);

    // Tulis atomik sah (N2-T03)
    const filePath = join(workDir, "uji.trnext.json");
    const payload = JSON.stringify({ schema: 6, project: { items: [{ id: "1", type: "item", name: "Tes", qty: 2.5, price: 120000 }] } });
    const wr = await desktop.writeProjectFileAtomic(filePath, payload);
    assert.equal(wr.status, "ok");
    assert.equal(wr.sha256, shaNode(payload));
    assert.deepEqual(readdirSync(workDir), ["uji.trnext.json"]);

    // Baca kembali sah
    const rd = await desktop.readProjectFile(filePath);
    assert.equal(rd.status, "ok");
    assert.equal(rd.content, payload);

    // Verifikasi baca-balik gagal → ditolak (tidak klaim ok)
    corruptReadback = true;
    const badRb = await desktop.writeProjectFileAtomic(filePath, payload);
    assert.equal(badRb.status, "error");
    assert.match(badRb.message, /checksum|baca-balik/i);
    corruptReadback = false;

    // Tolak path tidak sah (N2-T05)
    assert.equal((await desktop.writeProjectFileAtomic("relatif.json", payload)).status, "error");
    assert.equal((await desktop.writeProjectFileAtomic(join(workDir, "x.exe"), payload)).status, "error");
    assert.equal(existsSync(join(workDir, "x.exe")), false);

    // Tolak schema 99 (N2-T04) & berkas asal tetap utuh
    const origHash = shaNode(readFileSync(filePath, "utf8"));
    const s99 = await desktop.writeProjectFileAtomic(filePath, JSON.stringify({ schema: 99, project: { items: [] } }));
    assert.equal(s99.status, "error");
    assert.equal(shaNode(readFileSync(filePath, "utf8")), origHash);

    // Skema 7 Multi-RAB diterima jalur desktop, TETAPI tetap skema-aware:
    // 7 tanpa multiRab dan multiRab pada skema 6 ditolak (bukan sekadar batas naik).
    const multiPayload = JSON.stringify({
      schema: 7,
      project: {
        items: [],
        multiRab: { version: 1, activeId: "R1", nodes: [{ id: "R1", parentId: null, kind: "rab", name: "RAB" }], sheets: {} },
      },
    });
    const wr7 = await desktop.writeProjectFileAtomic(filePath, multiPayload);
    assert.equal(wr7.status, "ok");
    assert.equal(wr7.sha256, shaNode(multiPayload));
    assert.equal((await desktop.readProjectFile(filePath)).content, multiPayload);

    const hash7 = shaNode(readFileSync(filePath, "utf8"));
    const s7NoMulti = await desktop.writeProjectFileAtomic(filePath, JSON.stringify({ schema: 7, project: { items: [] } }));
    assert.equal(s7NoMulti.status, "error");
    const multiS6 = await desktop.writeProjectFileAtomic(filePath, JSON.stringify({ schema: 6, project: { items: [], multiRab: { version: 1, activeId: "R1", nodes: [], sheets: {} } } }));
    assert.equal(multiS6.status, "error");
    assert.equal(shaNode(readFileSync(filePath, "utf8")), hash7, "penolakan skema tidak menyentuh berkas");
  } finally {
    if (origWin === undefined) delete globalThis.window;
    else globalThis.window = origWin;
  }
});

test("N2-IND-01: saveIndicator membedakan tersimpan, otomatis, belum disimpan, dibatalkan, dan gagal", () => {
  const ok = store.saveIndicator(0, { status: "ok", error: null, at: 1 }, "10.15");
  assert.equal(ok.tone, "ok");
  assert.equal(ok.kind, "saved");
  assert.match(ok.label, /Tersimpan/);

  const auto = store.saveIndicator(2, { status: "ok", error: null, at: 1 }, "10.15");
  assert.equal(auto.tone, "warn");
  assert.equal(auto.kind, "auto");
  assert.match(auto.label, /Otomatis tersimpan/);

  const fail = store.saveIndicator(1, { status: "failed", error: "QuotaExceededError", at: 1 });
  assert.equal(fail.tone, "err");
  assert.equal(fail.kind, "failed");
  assert.match(fail.label, /Gagal simpan/);

  const dCancel = store.saveIndicator(1, { status: "ok", error: null, at: 1 }, null, { status: "cancelled" });
  assert.equal(dCancel.tone, "warn");
  assert.equal(dCancel.kind, "cancelled");
  assert.match(dCancel.label, /dibatalkan/i);

  const dFail = store.saveIndicator(1, { status: "ok", error: null, at: 1 }, null, { status: "failed", error: "Access denied" });
  assert.equal(dFail.tone, "err");
  assert.equal(dFail.kind, "failed");
  assert.match(dFail.title, /Access denied/);

  const dOk = store.saveIndicator(0, { status: "ok", error: null, at: 1 }, null, { status: "ok", path: "C:\\QA\\Uji.trnext.json", fileName: "Uji.trnext.json", atLabel: "10.20", rev: 2, sha256: "abcdef0123456789" });
  assert.equal(dOk.tone, "ok");
  assert.equal(dOk.kind, "saved");
  assert.match(dOk.label, /Tersimpan 10\.20/);
  assert.match(dOk.title, /revisi #2/);
});
