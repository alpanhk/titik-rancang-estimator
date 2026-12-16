# Audit Gap Estimator NEXT (salinan N) — terhadap PUTARAN-6 & alur estimator RAB→laporan

Tanggal: 16 Desember 2026 · Pelaksana: integrator N (dependensi lokal, build/kemasan, dokumentasi,
`tests/domain.test.ts`, `src/app/api/audit/route.ts`). Metode: hybrid — inventaris kode + probe terarah,
lalu integrasi & uji. Tanpa subagen, tanpa mengubah global/R17/data asli; modul selain mandat tidak disentuh.

## Identitas salinan

- `src/` N **identik** dengan `../Arena-Next-Cek36/src` (42 berkas, 0 perbedaan isi). Yang belum ada di N saat mulai:
  `Demo-Next.html`, `package-lock.json`, `node_modules/`, tes domain, dan API audit.
- `../Arena-Next-Evaluasi` lebih lama (masih `src/db/*`, belum ada panel Putaran 3–6) — bukan acuan fitur.
- Klaim PUTARAN-6 **terverifikasi ada di kode** (bukan hanya dokumen): buku harga + `priceOv` + AHSP/sumber daya custom,
  BBS (`0,006165·d²`), QTO/measurement rules/snapshot/diff/JSON konektor/IFC metadata, CPM FS/SS/FF/SF+lag+kalender+baseline,
  opname→termin→cash flow, EVM berbasis RAP, Data & Integritas (snapshot, ekspor/impor skema 6, workbook SpreadsheetML,
  pratinjau paste CSV/TSV, cetak/PDF browser, benchmark), virtualisasi RAB. UI E2E lama (`tests/skenario*.cjs`) tidak
  dijalankan ulang sesi ini karena build final menunggu perintah pemilik.

## Cakupan alur estimator (kode)

| Tahap | Status | Bukti utama |
|---|---|---|
| 1. Info proyek, overhead/profit/PPN, durasi | Ada | `src/domain/types.ts`, `src/data/sample.ts:defaultInfo` |
| 2. Struktur RAB (bab→item), ID stabil B01 | Ada | `src/domain/compute.ts:compute`, `src/panels/RabDocument.tsx` (virtualisasi) |
| 3. Volume: rincian 9 jenis / langsung / BIM (B02) | Ada | `src/domain/volume.ts`, `src/domain/bim.ts:volRowsFor` |
| 4. Harga: AHSP × koefisien (B05), harga langsung (B04), buku harga & override | Ada (simulasi) | `src/domain/compute.ts:ahspCalc`, `src/data/master.ts` (label simulasi) |
| 5. Hitung & rekap: agregat bab B09, DPP/PPN B10, NONPPN, pembulatan, terbilang | Ada | `compute.ts:summarize`, `src/core/format.ts:terbilang` |
| 6. Jadwal: aktivitas, CPM, float, jalur kritis, Kurva S, histogram | Ada (distribusi linear) | `src/domain/integration.ts:criticalPath,resourceHistogram` |
| 7. Kontrol 5D: progres, biaya aktual, EVM, opname/termin/cash flow | Ada | `integration.ts:earnedValue,makeTerm,cashFlow` |
| 8. Laporan & data: cetak/PDF browser, Excel SpreadsheetML, impor CSV/TSV, backup/snapshot/benchmark | Ada (parsial format) | `src/panels/laporan.tsx`, `src/panels/dataCenter.tsx`, `src/panels/PasteReview.tsx` |
| Audit server lokal (baru, mandat ini) | **Ditambahkan sesi ini** | `src/app/api/audit/route.ts` |

Panel: 32 entri registri (12 dokumen + 20 alat, `src/registry/meta.ts`) terpetakan di `src/registry/panels.tsx`.

## Prioritas gap

### P0 — integrator (selesai)
1. ~~Tidak ada lockfile/`node_modules`~~ → `npm install` lokal; `package-lock.json` terbentuk, termasuk **esbuild 0.25.12 sebagai devDependency sendiri** (persis, terpasang lokal — bundler tidak lagi bergantung pada arena-src).
2. ~~14+ uji Arena hilang; hanya E2E Playwright berpath Linux `/tmp/pt`~~ → `tests/domain.test.ts` **24 tes, semua PASS** (`npm run test:domain`), mencakup domain/progres (CPM, EVM, opname-termin)/BIM.
3. ~~Tidak ada API audit; health masih `putaran: 2`~~ → `src/app/api/audit/route.ts` (loopback-only, JSON-only, batas 8 MiB/60.000 item, tolak kunci `__proto__/constructor/prototype` & ID ganda, respons agregat saja; memakai `summarize()`+`projectHealth()` yang sama) dan `src/app/api/health/route.ts` diperbarui ke identitas NEXT Putaran 6/skema 6.
4. ~~Tidak ada bundler/`Demo-Next.html` yang dapat direproduksi dari N~~ → `tools/bundle-demo.mjs` + `tools/demo-entry.tsx`; **`Demo-Next.html` final di root N** — **terkini 628.329 B, SHA256 `4d9374200199d941ac45cd57c5a592227a0803ca67bd15797a22c1ebbbc9f4e9`** (sesi koreksi metadata ekspor), smoke `file://` PASS. Checkpoint historis (jangan dipakai): integrasi awal 624.827 B `30506ab79607bc2ec1aa185ad768886a62804b3f4ef31529395594fcd0c8f0d8`; freeze 628.324 B `48442de3c85c4c6c0c868755eef27c0b6965f3cf418dcd19ec3000161fc62a3f`. **Build Next production (`next build`, offline/telemetry off) PASS**; metadata ekspor kini `generator: "Next Putaran 6"` (format/skema tetap). `Source-Next.zip` dikemas ulang dari staging yang sama (hash arsip dilaporkan pada checkpoint pengiriman, tidak ditulis di dokumen ini).

### P1 — pemilik modul lain (tidak disentuh sesi ini)
5. IFC STEP hanya metadata: belum geometri/Pset/unit/spasial; belum konektor Revit langsung (jalur JSON konektor sudah ada).
6. CPM belum resource-leveling; Kurva S/histogram/biaya rencana = distribusi linear dalam aktivitas.
7. Workbook = SpreadsheetML `.xls`, PDF = dialog cetak browser; XLSX/PDF biner native belum ada.
8. Penyimpanan `localStorage` non-atomik; roadmap Tauri/SQLite/Rust di PUTARAN-6 belum dikerjakan.
9. ~~`src/app/api/health/route.ts` metadata usang~~ → sudah diperbarui ke NEXT Putaran 6 (sesi integrasi lanjutan).
10. E2E `tests/skenario*.cjs` berpath `/tmp/pt/...` — perlu `PW_PATH`/`APP_URL` & folder tangkapan yang ada di Windows.

### P2 — polish
11. Data master/contoh sintetis berlabel (bukan harga pasar); validasi AHSP berlisensi sebelum produksi.
12. Belum ada CI; tambahkan gate `typecheck` + `test:domain` bila repo jauh tersedia.

## Bukti sesi ini (dapat dijalankan ulang)

```sh
npm install            # lokal saja (tanpa -g); membuat package-lock.json + node_modules (termasuk esbuild lokal)
npm run typecheck      # PASS
npm run test:domain    # 24/24 PASS — node:test atas domain asli + audit API (tools/run-domain-tests.mjs)
node tests/progres-opname.cjs   # 29/29 PASS — progres & opname per minggu
node tests/bim-sync.test.mjs    # 9/9 PASS — sinkronisasi BIM/BBS
npm run bundle:demo    # Demo-Next.html final memakai esbuild devDependency lokal
node tools/bundle-demo.mjs --out Demo-Next.html --smoke   # smoke file:// PASS
npm run build          # Next production PASS: / ○, /api/health ○, /api/audit ƒ
```

Checkpoint historis — integrasi lanjutan (sudah digantikan): Demo 624.827 B, SHA256 `30506ab79607bc2ec1aa185ad768886a62804b3f4ef31529395594fcd0c8f0d8`,
0 referensi `src/href http`, 0 `_next/`, esbuild dari `node_modules` lokal; smoke `file://`: `.app` tampil, total
Rp4.778.074.135, 0 error konsol. Smoke live server produksi (port 3100, lalu dihentikan): `/api/health` →
`edition:NEXT, putaran:6, schema:6`; audit valid 200 (`totalAkhir 333000`), invalid 400, non-JSON 415. Lint: 0 error.

Checkpoint terkini — koreksi dua teks basi & kemas ulang: `generator` ekspor proyek kini `"Next Putaran 6"`
(`src/state/project.ts:416`; kunci/format/skema ekspor tidak berubah) dan SHA pada dokumen ini diperbarui.
Demo terkini 628.329 B, SHA256 `4d9374200199d941ac45cd57c5a592227a0803ca67bd15797a22c1ebbbc9f4e9`, 0 referensi
http/`_next/`; smoke `file://` PASS (total Rp4.778.074.135, 0 error konsol); build production PASS; uji
24 (domain) + 29 (progres-opname) + 9 (bim-sync) PASS; typecheck PASS. Bukti QA lama (`tests/skenario*` dan
tangkapan layar) **tidak diubah** — hanya dua teks/metadata di atas yang dikoreksi.

## Batasan tegas

- `Demo-Next.html` root, `.next` produksi, dan `Source-Next.zip` sudah jadi dan terverifikasi ekstrak; pengemasan distribusi lebih lanjut menunggu perintah.
- API audit hanya loopback + tanpa autentikasi: jangan paparkan ke jaringan; `bim` tidak diteruskan (audit RAB).
- Smoke bundler memakai playwright-core dari arena-src R17 (baca-saja) karena hanya esbuild yang dimandatkan sebagai devDependency; R17 tidak diubah. Postinstall esbuild tertahan kebijakan npm setempat, tetapi biner `@esbuild/win32-x64` tetap berfungsi (terbukti pada build demo).
