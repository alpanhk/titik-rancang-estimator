# Arena NEXT — titik masuk browser

Gerbang Arena untuk sumber **Estimator NEXT** (`next/` di akar repositori ini): demo
offline satu berkas, sumber Next/React, dan brief tahap N1–N6. Baca dokumen ini dulu,
lalu [`PROMPT.md`](PROMPT.md).

## Mulai di sini

1. **Demo offline** — buka [`next/Demo-Next.html`](../../next/Demo-Next.html) dari disk
   (`file://`, tanpa server/CDN; unduh dulu dari GitHub). Panduan pengguna:
   [`next/BACA-DULU.md`](../../next/BACA-DULU.md).
2. **Sumber** — [`next/src/`](../../next/src): `core/ domain/ data/ panels/ shell/
   docking/ registry/ state/ adapters/`, `app/api/` (hanya loopback, opsional).
   Alat: [`next/tools/`](../../next/tools); uji: [`next/tests/`](../../next/tests).
3. **Konteks R17** — [`ARENA.md`](../../ARENA.md) dan
   [audit 15 Desember 2026](../../outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/01-Audit.md)
   (+ [PDF audit](../../outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Audit-Estimator-R17.pdf)).
4. **Tiga video** — [analisis tiga video](../../outputs/analisis-video/README.md):
   CIVIL STUDIO, Open BIM Quantities, Plexos Project (48 cuplikan; acuan tata letak
   utama Open BIM Quantities 40:00). Atlas: [PDF](../../outputs/analisis-video/Atlas.pdf) ·
   [HTML](../../outputs/analisis-video/Atlas.html).
5. **Catatan NEXT** — [`next/docs/PUTARAN-6.md`](../../next/docs/PUTARAN-6.md),
   [`next/docs/AUDIT-GAP-NEXT.md`](../../next/docs/AUDIT-GAP-NEXT.md),
   [`next/NOTICE-BUNDLE.md`](../../next/NOTICE-BUNDLE.md) (lisensi bundle Demo).

## Baseline terverifikasi

| Item | Identitas |
|---|---|
| ZIP baseline | `Source-Next.zip` 481.005 B, 65 berkas |
| SHA256 ZIP | `9e66f5899b0c8e5898c1902e03ad34fd16db23a679abac289536519426749a2c` |
| Demo | `next/Demo-Next.html` 628.329 B, SHA256 `4d9374200199d941ac45cd57c5a592227a0803ca67bd15797a22c1ebbbbc9f4e9` |
| Audit r2 | Lulus tanpa blocker (tes 24/24, 29/29, 9/9; `tsc` PASS; demo `file://` dan bench 25k terverifikasi) |

## Brief tahap

| Brief | Isi | ZIP hasil terakhir | SHA256 | Status |
|---|---|---|---|---|
| — (baseline) | `next/` hasil publish | `Source-Next.zip` | `9e66f589…426749a2c` | ✅ terverifikasi |
| [N1](N1.md) | Kenyamanan workspace, ribbon, docking/resize, fokus input, alur RAB minim jendela | belum ada | — | ⏳ belum dikerjakan |
| [N2](N2.md) | Shell desktop Windows (Tauri) offline untuk antarmuka Next | belum ada | — | ⏳ belum dikerjakan |
| [N3](N3.md) | Mesin hitung Rust R17 dan master lewat satu adapter berversi | belum ada | — | ⏳ belum dikerjakan |
| [N4](N4.md) | Migrasi salinan proyek lama (dua arah) dengan rollback dan bukti kesetaraan | belum ada | — | ⏳ belum dikerjakan |
| [N5](N5.md) | Revit 2027 sebagai sumber BIM eksternal (tanpa geometri tersimpan) dan Excel asli `.xlsx` | belum ada | — | ⏳ belum dikerjakan |
| [N6](N6.md) | BBS, CPM, EVM, opname-termin, 4D/5D terintegrasi, uji penerimaan menyeluruh | belum ada | — | ⏳ belum dikerjakan |

## Status belum dikerjakan (batas jujur)

- Belum ada koneksi langsung ke Revit; IFC hanya metadata STEP; model BIM = simulasi data sintetis.
- Belum ada `.xlsx`/PDF biner native (Excel = SpreadsheetML `.xls`; PDF via cetak browser).
- Belum ada resource leveling otomatis; belum ada versi desktop Tauri/SQLite.
- Persistensi hanya `localStorage tr.*` per-berkas/profil (bukan transaksional); cadangan utama = ekspor JSON.
- Harga & AHSP contoh = sintetis, bukan harga pasar/resmi.
- Server Next live `/api/audit` hanya loopback dan opsional; uji `tests/skenario*.cjs` butuh Playwright + path `/tmp/pt` (override via `PW_PATH`/`SHOT_DIR`).

## Skenario validasi (dari `next/`)

```sh
npm ci                      # dependensi terkunci dari package-lock.json (lokal)
npm run test:domain         # 24 uji domain + audit API
node tests/progres-opname.cjs   # 29 uji progres/opname
node tests/bim-sync.test.mjs    # 9 uji sinkronisasi BIM/BBS
npm run typecheck           # tsc --noEmit
npm run bundle:demo -- --out <temp>/Demo-Next.html   # rebuild; bandingkan SHA256 dengan Demo terbit
npm run build               # build Next production (opsional, tulis .next/ — jangan commit)
```

Demo hasil rebuild harus byte-identik bila sumber tidak berubah; ubah sumber → perbarui SHA di tabel baseline.

## Protokol ZIP tahap terakhir (cegah mulai ulang)

1. **Registry di tabel "Brief tahap" adalah satu-satunya penunjuk basis.** Sebelum tahap baru, temukan baris terisi terakhir (ZIP + SHA256).
2. Tahap berikutnya **wajib mulai dari ZIP tersebut**, bukan dari baseline `9e66f589…`, bila baris tahap lebih tinggi sudah terisi.
3. Verifikasi SHA256 ZIP basis terhadap registry; bila tidak cocok, **berhenti** dan laporkan — jangan menimpa registry diam-diam.
4. Kerjakan hanya delta tahap itu; hasilkan ZIP baru (`Source-Next-<tahap>.zip`), catat SHA256 dan daftar berkas berubah vs ZIP basis.
5. Perbarui baris registry tahap tersebut (ZIP, SHA256, status) pada commit yang sama dengan hasil tahap. Tanpa pembaruan registry, tahap dianggap belum selesai.
6. ZIP tidak pernah memuat `node_modules/`, `.next/`, `evidence/`, audit lokal, token, atau data asli — pola yang sama dengan baseline.
