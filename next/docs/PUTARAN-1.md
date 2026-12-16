# Titik Rancang Estimator NEXT — Putaran 1

Arsitektur antarmuka, workspace, docking, navigasi, dan hubungan antar-panel.
Dokumen ini sengaja dipisah dari ruang kerja aplikasi. Ringkasannya juga tersedia di dalam aplikasi: **F1** atau **Tampilan › Bantuan**.

## 1. Menjalankan

```sh
npm install
npm run dev        # http://localhost:3000
npm run build && npm run start
```

Aplikasi berjalan sepenuhnya di sisi klien: tanpa login, tanpa API eksternal, tanpa environment variable, tanpa database.
(Templat proyek menyertakan PostgreSQL/Drizzle dan `/api/health`, tetapi prototipe tidak memakainya.)
Seluruh state disimpan di `localStorage` dengan awalan `tr.`; **File › Reset Simulasi** menghapus semuanya.

## 2. Akses ke repositori R17 — pernyataan jujur

- Repositori `alpanhk/titik-rancang-estimator` **dapat diakses** dan disalin baca-saja ke direktori sementara. Tidak ada yang diubah.
- Yang dibaca: `README`, `ARENA.md`, sebagian `08-Aturan-Bisnis.md` (B01–B11) dan sebagian `03-Navigasi.md`.
- Yang **tidak** dibaca: source code `studio/`, `src/`, `revit/` secara mendalam, PDF audit, dokumen 02, 04–07, 09–12, serta folder Bukti.
- Video referensi (Civil Studio, CYPE Open BIM Quantities, Plexos) **tidak dapat ditonton**; rancangan memakai uraian hasil analisis yang ada di dalam brief.

Aturan R17 yang diadopsi: ID internal stabil terpisah dari nomor struktur dan kode AHSP (B01); volume = jumlah rincian atau input langsung (B02);
harga langsung bila tanpa analisa (B04); komponen = koefisien × harga dasar (B05); subtotal kelompok = agregat anak (B09); pajak di rekap (B10).
Contoh uji dari ARENA.md (2,5 m² × Rp120.000 = Rp300.000 sebelum pajak) dijalankan pada Skenario A dan hasilnya cocok.

## 3. Keputusan desain

| Keputusan | Alasan |
| --- | --- |
| Satu jendela, semua tampilan adalah **panel** dengan identitas stabil | Menghapus perpindahan halaman; konteks tidak pernah hilang karena tidak ada "halaman" yang diganti. |
| Workspace awal **Estimasi**: RAB ±68% tinggi, satu kelompok rincian di bawah, Navigator/Database/Properties auto-hide di tepi | Tabel mendapat ruang terbesar, tetapi hubungan "pilih pekerjaan → asal harga dan volume" langsung terlihat. Tidak ada viewer BIM. |
| 11 tab ribbon diringkas menjadi **6 tab + tab kontekstual** (Alat Model / Jadwal / Laporan / Volume) | RAB, Analisa, Volume dan Database bekerja pada konteks pekerjaan yang sama; memisahnya ke tab berbeda mengulang masalah R17. Tab default (Beranda) hanya berisi kerja estimator, bukan pengaturan workspace. |
| Docking engine **buatan sendiri** berbasis pointer event | Kontrol penuh atas aturan "seret tab = satu panel, seret bilah = kelompok", Esc batal, kompas, auto-hide, dan dapat diuji otomatis dengan mouse sungguhan (HTML5 drag-and-drop tidak bisa). Model layout murni JSON sehingga mudah dipetakan ke jendela OS pada versi desktop. |
| Zona lepas berdasarkan posisi (tepi 26% = belah, tengah = tab) + penanda tepi workspace; floating window memakai kompas eksplisit | Target besar untuk panel ter-dock; floating window tidak ter-dock tanpa sengaja saat hanya digeser. |
| Semua konteks kerja disimpan di **Document State**, bukan state komponen | Pilihan, kolom aktif, lipatan bab, filter, lebar kolom, posisi scroll, draf sel, draf catatan bertahan saat panel dipindah, workspace diganti, dan browser dimuat ulang. |
| Draf sel tidak dikonfirmasi otomatis saat fokus berpindah ke panel lain | Draf tidak hilang dan tidak masuk data tanpa disadari; status bar dan toolbar RAB menandainya. Klik sel lain di RAB tetap mengonfirmasi (perilaku Excel). |
| Kunci konteks per panel (ikon gembok, bilah kuning "TERKUNCI", ikon pada tab) | Membandingkan dua pekerjaan tanpa membuka jendela kedua. |
| Rincian volume dihitung dari parameter (n, P, L, T, faktor) dengan rumus terlihat dan sketsa | Asal setiap angka dapat ditelusuri; tidak ada angka yang diturunkan dari total. |
| Pelat pada viewer digambar transparan dan tidak menghalangi klik | Temuan uji: klik pondasi justru memilih pelat atap di atasnya. |

## 4. Peta hubungan panel dan dokumen

Satu pilihan pekerjaan (`Selection Manager`) mengendalikan semua panel:

```
                       ┌────────────── Navigator · Validasi · Rekap · Grafik · Riwayat (klik → pilih + gulir)
                       ▼
 RAB (pilih baris) ──► pekerjaan aktif ──► Properties        ID, struktur, volume, harga, keterkaitan
        ▲                    │           ├► Detail AHSP       koefisien × harga dasar + overhead/profit
        │                    │           ├► Rincian Volume    baris rumus + sketsa → kolom Volume RAB
        │                    │           ├► Catatan           draf / tersimpan
        │                    │           ├► Biaya & Progres   kuantitas, % terlaksana, nilai
        │                    │           ├► Daftar Elemen     ID elemen + kuantitas per elemen (Σ = volume RAB)
        │                    │           ├► Model BIM         sorot elemen terkait
        │                    │           └► Jadwal/Kontrol    sorot aktivitas induk
        │                    │
 Model BIM (klik elemen) ────┘  + Properti Elemen (satu elemen → beton, bekisting, besi)
 Database Master (klik ganda AHSP) → menerapkan analisa ke pekerjaan aktif
 Kalkulator Volume → menambah baris ke Rincian Volume pekerjaan aktif
 Timeline 4D → status warna elemen pada Model BIM
```

Klasifikasi: **dokumen** (area tengah) = RAB, Analisa Harga, Rekapitulasi, Jadwal, Pengendalian Biaya, Pratinjau Laporan, Bantuan.
**Panel pendukung** = 18 lainnya. **Dialog** hanya untuk hal tidak rutin (proyek baru, simpan workspace, konfirmasi hapus/reset).

## 5. Arsitektur dan pengembangan lanjutan

```
src/
  core/      store.ts (store mini + persist + pemulihan scroll), format.ts (angka Indonesia, parser rumus)
  domain/    types.ts, volume.ts (rumus), compute.ts (BUSINESS LOGIC ADAPTER), bim.ts (MOCK BIM ADAPTER)
  data/      master.ts, sample.ts (DATA PROVIDER)
  docking/   model.ts (DOCKING ENGINE: pohon layout + operasi murni), DockView.tsx, presets.ts
  state/     project.ts (PROJECT STATE + undo/redo + riwayat), ui.ts (DOCUMENT STATE + SELECTION MANAGER),
             layout.ts (LAYOUT STATE + WORKSPACE MANAGER), app.ts (menu/dialog/palet, tidak dipersist)
  registry/  meta.ts + panels.tsx (PANEL REGISTRY), commands.tsx (COMMAND REGISTRY)
  panels/    RabDocument, estimasi, pendukung, bim, plan, laporan
  shell/     AppShell.tsx, Ribbon.tsx (APPLICATION SHELL)
```

- Tiga state disimpan terpisah: `tr.layout.v1`, `tr.project.v1`, `tr.docstate.v1` (+ `tr.scroll.v1`). Operasi layout tidak pernah menyentuh store proyek.
- **Menambah fitur** = satu entri di `registry/meta.ts`, satu komponen di `registry/panels.tsx`, opsional perintah di `registry/commands.tsx`. Ribbon, palet, pintasan, dan menu membaca registri yang sama.
- **Menuju desktop Windows (Tauri, seperti R17):** `domain/compute.ts` adalah satu-satunya titik yang perlu diganti dengan `invoke` ke mesin Rust; `state/project.ts` diganti penyimpanan berkas; `FloatWin` sudah menyediakan field `screen` untuk dipetakan ke jendela OS multi-monitor.
- **Putaran 4:** `domain/bim.ts` diganti konektor Revit/IFC dengan antarmuka yang sama (`matchEls`, `measureEl`, `volRowsFor`, `RULES`).

## 6. Pengujian yang benar-benar dijalankan

Alat: `tests/skenario.cjs` — Playwright + Chromium headless terhadap build produksi, mengoperasikan UI dengan mouse dan keyboard (bukan memanggil fungsi internal).
Viewport 1366×768 kecuali Skenario H. Tangkapan layar: `docs/bukti/`. Menjalankan ulang: `node tests/skenario.cjs` (butuh `playwright-core`).

| Skenario | Hasil | Yang diverifikasi |
| --- | --- | --- |
| A Pengguna baru | **PASS** | Proyek baru → RAB kosong → "Tambah Bab pertama" terlihat, tanpa panel BIM; input keyboard 2,5 × 120.000 = 300.000,00; baris aktif awal proyek contoh berada di dalam viewport |
| B Multiple panel | **PASS** | Navigator atas + Database bawah di kiri; Model BIM atas + Properties bawah di kanan; RAB tetap di tengah (811 px) |
| C Tab individual | **PASS** | Hanya Rincian Volume yang pindah; AHSP & Validasi tetap di kelompok dengan id yang sama; digabung kembali |
| D Floating | **PASS** | Lepas, pindah, resize (sudut kanan-bawah), maksimal, restore, dock kembali, Esc membatalkan, posisi floating diingat |
| E Kontinuitas | **PASS** | Pilihan, scroll (520 → 520), ekspansi bab, draf sel, draf catatan, filter, layout dan total proyek pulih setelah ganti workspace dan reload |
| F Sinkronisasi | **PASS** | RAB, Properties, Detail AHSP, Rincian Volume, Model (16 balok / 20 kolom), Daftar Elemen, Jadwal mengikuti; kunci konteks; klik elemen → pekerjaan |
| G Workspace custom | **PASS** | Simpan "Estimasi Pribadi", pindah, kembali, reload, reset; total dan jumlah pekerjaan tidak berubah |
| H Resize | **PASS** | 1920×1080, 1366×768, 1280×720: kontrol penting terlihat, ribbon tidak terpotong; splitter, ciutkan ribbon, maksimalkan RAB, restore |
| I Tanpa BIM | **PASS** | Tidak ada panel BIM; AHSP, volume, rekap berfungsi; panel menutupi 98,1% area kerja |
| J Multiple document | **PASS** | Tiga dokumen, berdampingan, pindah tab antar-kelompok, maksimal, restore, "Pulihkan layout sebelumnya" |
| K Tambahan | **PASS** | Tutup lalu buka kembali RAB, auto-hide → flyout → pin, kunci layout, dock lewat menu tanpa drag |

Putaran uji pertama menemukan satu kegagalan pada F (klik pondasi memilih pelat atap); diperbaiki, lalu seluruh skrip dijalankan ulang. Tidak ada error konsol.

**BELUM DIUJI** (tersedia di kode, tetapi tidak diverifikasi):

- Resolusi 2560×1440 dan ultrawide; browser selain Chromium; layar sentuh.
- Kenyamanan drag oleh manusia (uji otomatis hanya membuktikan hasilnya benar).
- Tujuh pegangan resize floating lainnya, resize flyout auto-hide, ubah lebar kolom RAB.
- Undo/redo, tempel dari Excel, salin baris, pindah/indent baris, pakai struktur bab standar.
- Cetak/PDF, ekspor CSV, tombol layar penuh, putar Timeline 4D, tab ribbon kontekstual (hanya terlihat di tangkapan layar).
- Tombol overflow "Lainnya" pada ribbon: pada 1280 px semua grup masih muat sehingga jalur overflow tidak terpicu.
- Kinerja dengan ribuan baris (belum ada virtualisasi; proyek contoh 163 baris: 125 pekerjaan + 38 bab/sub bab).

## 7. Keterbatasan dan fungsi simulasi

- **Model BIM, Daftar Elemen, Measurement Rules, Sinkron Revit, Impor IFC**: simulasi. Model 240 elemen dibangkitkan dari parameter grid; tidak ada koneksi Revit/IFC. Viewer berupa proyeksi isometrik SVG (putar 90°, zoom, geser), bukan mesin 3D.
- **Jadwal, progres, biaya aktual**: data contoh. Tanpa ketergantungan, lintasan kritis, kalender, baseline; Kurva S dari distribusi linear. Progres dapat diubah di Pengendalian Biaya.
- **Database harga dan AHSP**: data sintetis (48 analisa, 69 sumber daya), belum dapat disunting. Bukan harga resmi.
- **Rasio besi kg/m³** adalah estimasi awal, bukan Bar Bending Schedule.
- **Penyimpanan**: `localStorage`. "Simpan" hanya menandai status; belum ada berkas proyek, versi, baseline, atau backup.
- **Belum ada**: RAP terpisah, perbandingan estimasi, multi-seleksi sel, formula antar-sel, freeze kolom yang dapat diatur, cash flow, opname, tagihan.
- **Minimize** pada title bar dinonaktifkan (ditangani jendela OS); **Close** menutup proyek.
- **Build HTML mandiri satu berkas tidak disediakan**: keluaran Next.js memakai jalur aset absolut sehingga tidak dapat dibuka langsung dari disk.

## 8. Rekomendasi Putaran 2 (penyusunan RAB dan efisiensi estimator)

1. Virtualisasi baris + uji 20.000 pekerjaan; seleksi rentang sel, isi-ke-bawah, salin/tempel blok multi-kolom dua arah dengan Excel.
2. Pencarian AHSP langsung di sel (popup dengan harga dan sumber) menggantikan datalist; tampilkan beda harga sebelum mengganti.
3. Drag-and-drop baris untuk menyusun struktur; duplikat pekerjaan / kelompok tanpa menggandakan ID.
4. Kolom yang dapat ditampilkan/disembunyikan/dibekukan per dokumen; tampilan tersimpan per pengguna.
5. Mode perbandingan: dua dokumen RAB (revisi) berdampingan dengan penanda selisih.
6. Alasan koreksi volume wajib (B02) dan pembeda harga survei / penawaran / paket (B04) di Properties.
7. Uji kegunaan dengan estimator pengguna Excel: ukur waktu "proyek baru → 20 pekerjaan pertama" dibanding R17.
