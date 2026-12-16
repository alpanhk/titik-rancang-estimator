# BACA DULU — Estimator NEXT (Demo offline & sumber)

Panduan singkat berbahasa Indonesia: dari membuka berkas HTML sampai RAB, docking, BIM, opname, ekspor/cadangan,
dan batas kemampuan offline. Aplikasi berjalan **penuh di peramban** — tanpa login, tanpa basis data, tanpa internet.

## 1. Membuka Demo (cara termudah)

1. Salin/letakkan `Demo-Next.html` di mana saja (mis. Desktop), lalu **klik dua kali** — terbuka di peramban
   (Chrome/Edge/Firefox modern). Tidak perlu server, tidak perlu `npm`, tidak perlu internet.
2. Satu berkas itu sudah memuat seluruh program (JS+CSS inline, tanpa CDN/font eksternal, tanpa folder `_next`).
3. Yang tampil: **proyek contoh** “Pembangunan Gedung Kantor 3 Lantai” (data simulasi berlabel) pada workspace
   **Estimasi** — RAB di tengah, Detail AHSP & Rincian Volume di bawah mengikuti pekerjaan aktif.
4. Mulai dari nol: tombol **Proyek baru** atau **Coba proyek kosong** pada bilah petunjuk / menu File.
5. **Penting soal data:** pekerjaan tersimpan di `localStorage` peramban (kunci `tr.*`). Pindah peramban/profil =
   data kosong lagi; membersihkan data situs = hilang. **Cadangkan berkas JSON secara berkala** (Bagian 7).

## 2. Alur RAB (pusat aplikasi)

1. **Susun struktur:** *Tambah Bab → Tambah Pekerjaan* (ribbon Beranda). Klik baris untuk memilih; semua panel
   mengikuti baris aktif. Nomor bab/item terhitung otomatis; subtotal bab = jumlah anaknya.
2. **Isi tiap pekerjaan:** uraian, satuan, lalu pilih salah satu sumber nilai —
   - *Harga langsung:* isi Harga Satuan (Rp) dan Volume; atau
   - *AHSP:* isi Kode AHSP (klik dua kali/popup memilih dari Database Master; harga ikut analisa).
   Nilai boleh memakai rumus diawali `=` (mis. `=2*150000`, desimal koma `2,5` didukung). Rumus tidak valid
   ditandai, tidak pernah diam-diam menjadi 0.
3. **Volume dari rincian:** panel *Rincian Volume* / *Kalkulator Volume* — baris berumus terlihat
   (n, P×L, P×L×T, trapesium, keliling, dua/tiga sisi, faktor) lengkap dengan sketsa. Volume pekerjaan =
   jumlah rincian; tanpa rincian memakai Volume langsung.
4. **Detail AHSP:** panel bawah menampilkan koefisien × harga dasar per sumber daya + overhead/profit.
   Harga efektif dapat ditimpa per proyek (override) atau mengikuti **buku harga wilayah/periode**
   (Database Harga & AHSP) tanpa mengubah master; AHSP master dapat disalin menjadi AHSP proyek dan disunting.
5. **Rekap:** menu *Rekapitulasi* — Jumlah Harga, DPP (item bertanda `NONPPN` pada uraian dikecualikan),
   PPN sesuai pengaturan proyek, pembulatan ke bawah Rp1.000 (ditampilkan sebagai koreksi), dan terbilang.
   Panel *Validasi* merangkum galat/warning (harga kosong, volume nol, satuan beda AHSP).
6. **Tempel dari Excel:** salin blok sel lalu *Tempel Excel* — selalu lewat **pratinjau validasi** dulu.

## 3. Docking & workspace (satu jendela, banyak panel)

- Seret **tab** untuk memindah satu panel; seret **bilah** untuk membelah kelompok; `Esc` membatalkan seretan.
- Lepas di tepi = belah; lepas di tengah = jadikan tab. Panel bisa *floating* (jendela mengambang, dapat di-resize
  dari sudut), *auto-hide* di tepi (klik untuk flyout, pin untuk menetap), atau dimaksimalkan.
- **Kunci konteks** (ikon gembok): panel terkunci tetap menunjuk pekerjaan pembandingnya.
- Workspace bawaan: Estimasi, BIM, Jadwal & Kontrol, Laporan, dll. Workspace sendiri dapat disimpan
  (menu Workspace) dan bertahan setelah reload. `Ctrl+K` membuka palet perintah.
- Pilihan baris, lipatan bab, draf sel/catatan, filter, dan posisi gulir bertahan antar-panel dan setelah reload
  (draf **tidak** terkonfirmasi diam-diam saat pindah panel).

## 4. BIM Quantity Takeoff (simulasi — bukan model Revit asli)

- Panel *Model BIM*: viewer ortografis enam sisi dari model contoh (240 elemen grid), isolasi kategori,
  zoom/pan, klik elemen ↔ baris RAB dua arah.
- *Measurement Rules*: kategori elemen → besaran (beton/bekisting/besi) → pekerjaan & AHSP; aturan dapat
  dimatikan, diarahkan ke AHSP lain, rasio besi dapat diubah.
- QTO di panel *BIM Quantity Takeoff*: **pratinjau dulu** (kategori/tipe/level/jumlah elemen/kuantitas/AHSP),
  baru *Terapkan* — volume BIM menggantikan sumber volume agar tidak dobel hitung. Sinkronisasi memperbarui
  baris terpetakan lama tanpa membuat pekerjaan baru/duplikat.
- *Snapshot* membandingkan revisi model (baru/hilang/berubah). Impor yang didukung: **JSON konektor**
  (elemen+dimensi tervalidasi) dan **IFC STEP** (metadata entitas saja).
- Batas jujur: model bawaan adalah **data sintetis**; belum ada koneksi langsung ke proses Revit, belum ada
  triangulasi geometri/property-set IFC lengkap — itu butuh adapter desktop (lihat `docs/PUTARAN-6.md`).

## 5. Jadwal, progres, dan opname (5D)

1. *Planning & CPM*: buat aktivitas dari WBS, atur durasi/regu/kalender/hari libur, hubungkan dependensi
   **FS/SS/FF/SF + lag**; jalur kritis, float, baseline, Kurva S, dan histogram sumber daya dihitung dari
   aktivitas yang sama. *Timeline 4D* mewarnai elemen model menurut jadwal.
2. *Pengendalian Biaya / Cost Control 5D*: isi **progres %** per aktivitas dan catat **biaya aktual sebagai
   entri per minggu** (bukan angka turunan). Progres lama (panel lama) dan register opname disatukan per minggu,
   sehingga nilai minggu lalu tidak berubah oleh data minggu berikutnya.
3. **Opname → termin:** isi opname kumulatif (%) per minggu, buat termin — bruto dikurangi retensi dan
   pengembalian uang muka sesuai pengaturan proyek; catat pembayaran; *cash flow* mengikuti entri tersebut.
4. **EVM** berbasis RAP menampilkan CPI, SPI, CV, SV, EAC, ETC, VAC, TCPI, dan forecast durasi.
   Kurva S/histogram memakai distribusi linear dalam aktivitas; **belum ada resource leveling otomatis**.

## 6. Laporan

Panel *Pratinjau Laporan* (+ parameter laporan): RAB, rekap, analisa AHSP, rincian volume, BBS
(bar bending schedule — berat `0,006165·d²` per meter, dapat diterapkan ke volume pembesian),
jadwal/jalur kritis, EVM/cash flow, kebutuhan sumber daya. Cetak/PDF memakai dialog cetak peramban.

## 7. Ekspor, impor & cadangan (Data & Integritas)

Panel *Data & Integritas* menyediakan seluruhnya:

- **Cadangan berkas:** *Ekspor proyek (JSON)* — inilah cadangan utama Anda; simpan di luar peramban.
  *Impor proyek* membaca kembali (skema divalidasi; versi lebih baru ditolak dengan pesan jelas).
- **Snapshot:** rekam keadaan proyek saat ini di peramban; *Pulihkan sebagai proyek baru* membuka salinan
  tanpa menimpa proyek aktif.
- **Verifikasi simpan:** memeriksa simpanan peramban dapat dibaca kembali.
- **Excel:** ekspor workbook `.xls` multi-sheet (SpreadsheetML, dibuka Excel/LibreOffice) — *bukan* `.xlsx` biner.
- **CSV/TSV:** impor lewat tempel/pratinjau validasi.
- **Benchmark:** pengukuran kinerja perangkat ini (mis. puluhan ribu pekerjaan) — angka satu mesin, bukan janji.

*File › Reset Simulasi* menghapus seluruh `localStorage` aplikasi. Sebelum reset, ekspor JSON dulu bila perlu.

## 8. Batas kemampuan offline (penting)

| Mampu (offline penuh) | Belum / terbatas |
|---|---|
| Demo satu berkas `file://`: RAB, rumus aman, AHSP, BIM simulasi, CPM, opname/EVM, laporan | Tidak ada koneksi Revit langsung; IFC hanya metadata STEP |
| Seluruh hitungan di peramban; tanpa login/database/API online | Harga & AHSP contoh = **sintetis**, bukan harga pasar/resmi |
| Ekspor/impor JSON proyek, Excel SpreadsheetML, tempel CSV/Excel | `.xlsx`/PDF biner native belum dibuat (PDF via cetak peramban) |
| Penyimpanan otomatis `localStorage` | Kuota peramban terbatas; bukan berkas transaksional desktop (tidak atomik) |
| Audit API lokal **opsional** bila menjalankan server Next (`/api/audit`, hanya loopback) | Versi desktop (Tauri/SQLite) belum ada — roadmap di `docs/PUTARAN-6.md` |

## 9. Membangun ulang dari sumber (pengembang)

```sh
npm install            # lokal saja; memasang dependensi termasuk esbuild (devDependency, terkunci di lockfile)
npm run bundle:demo    # hasilkan Demo-Next.html mandiri di root (tambah --smoke untuk uji file://)
npm run build          # aplikasi Next production (offline; NEXT_TELEMETRY_DISABLED=1 bila perlu)
npm run test:domain    # 24 uji domain + audit API
node tests/progres-opname.cjs   # 29 uji progres/opname
node tests/bim-sync.test.mjs    # 9 uji sinkronisasi BIM/BBS
npm run typecheck      # pemeriksa tipe
```

Isi arsip `Source-Next.zip`: sumber `src/`, `tools/` (bundler & runner uji), `tests/`, `docs/`,
konfigurasi, `package.json`+`package-lock.json`, `Demo-Next.html` final, dan panduan ini —
**tanpa** `node_modules/`, `.next/`, data pribadi, dan bukti QA lama.
