# Titik Rancang Estimator NEXT — Putaran 6

Aplikasi melanjutkan source Putaran 2 dalam repositori yang sama. Spreadsheet, docking, workspace, penyimpanan, dan mesin total tidak ditulis ulang; Putaran 3–6 menambah database proyek, BBS, BIM quantity takeoff, CPM/4D, cost control 5D, laporan, pemulihan, dan benchmark di atas data proyek yang sama.

## Referensi yang benar-benar dibaca

- README analisis tiga video dari repositori R17 dibaca untuk keputusan ruang kerja, kontrak panel mengikuti pilihan, dan kriteria penerimaan. Saya tidak mengklaim menonton seluruh video atau memeriksa semua 48 screenshot satu per satu.
- Putaran sebelumnya membaca `ARENA.md`, sebagian aturan bisnis B01–B11, dan sebagian dokumen navigasi. Source desktop `studio/`, mesin Rust `src/`, konektor `revit/`, PDF audit, dan seluruh lampiran belum diaudit mendalam dalam sesi ini.
- Prinsip yang dipakai: RAB tetap pusat seperti Excel/CIVIL STUDIO, panel mengikuti baris seperti Open BIM Quantities, jadwal-model-biaya terhubung seperti Plexos, dan docking fleksibel seperti Revit.

## Yang telah diimplementasikan

### Putaran 3 — database, AHSP, dan volume

- Buku harga wilayah/periode memengaruhi harga efektif tanpa mengubah master. Override harga, sumber daya custom, dan AHSP custom hidup di proyek, ikut undo, ekspor, dan impor.
- AHSP master dapat disalin ke proyek; nama, satuan, komponen, dan koefisien salinan dapat disunting. Satu AHSP tetap dapat dipakai banyak pekerjaan, dan daftar pemakai menunjukkan asal harga.
- Kalkulator bergambar dan rincian dimensi lama dipertahankan. BBS baru menghitung mark, diameter, bentuk, segmen, kait, sambungan, jumlah, dan berat `0,006165·d²`; penerapan BBS mengganti sumber volume agar tidak terjadi double counting.
- Kebutuhan tenaga, material, dan alat dihitung dari volume RAB × koefisien AHSP. Analisa teknik menurunkan OH, regu, dan saran durasi dari koefisien yang sama.

### Putaran 4 — BIM quantity takeoff

- Viewer orbit ortografis menampilkan enam sisi elemen, kategori, isolasi, zoom, pan, dan seleksi dua arah dengan RAB.
- Model browser mengelompokkan kategori/level/tipe. QTO mempratinjau kategori, tipe, level, besaran, jumlah elemen, kuantitas, dan AHSP sebelum diterapkan.
- Measurement rules dapat diaktifkan/dimatikan, diarahkan ke AHSP lain, dan rasio besi dapat diubah. Sinkronisasi mengenali pemetaan lama yang filternya tidak lengkap, memperbarui baris pertama, dan melaporkan duplikat tanpa membuat baris baru.
- Snapshot membandingkan revisi dan mendaftarkan elemen baru, hilang, dan berubah. JSON konektor Revit divalidasi dan dimuat sebagai elemen nyata untuk QTO; IFC STEP membaca metadata entitas.

### Putaran 5 — scheduling, 4D, dan cost control 5D

- Jadwal dapat dibuat dari WBS proyek kosong. Aktivitas, durasi, regu, kalender, hari libur, dependensi FS/SS/FF/SF, lag, CPM, float, jalur kritis, baseline, Kurva S, dan histogram sumber daya semuanya memakai aktivitas yang sama.
- Gantt menampilkan progres, baseline, dependensi, dan jalur kritis. Timeline 4D mewarnai elemen dari jadwal tersebut.
- Biaya aktual dicatat sebagai entri, bukan angka turunan. Opname kumulatif menghasilkan termin dengan retensi dan pengembalian uang muka; pembayaran dan cash flow mengikuti entri itu.
- EVM memakai RAP untuk PV, EV, dan AC agar basisnya sebanding. Panel menampilkan CPI, SPI, CV, SV, EAC, ETC, VAC, TCPI, dan forecast durasi.

### Putaran 6 — integrasi

- Workspace dan ribbon membuka modul baru tanpa halaman terpisah. Seleksi eksternal sekarang menyelaraskan grid, sehingga klik elemen, aktivitas, atau validasi tidak meninggalkan sel lama.
- Data & Integritas menyediakan verifikasi simpan, snapshot, pemulihan sebagai proyek baru, ekspor/impor proyek, workbook Excel multi-sheet, impor CSV/TSV melalui pratinjau validasi, laporan cetak/PDF, dan benchmark.
- Laporan bertambah BBS, jadwal/jalur kritis, serta EVM/cash flow. Skema proyek naik ke versi 6 dan impor mempertahankan database proyek, BBS, BIM, jadwal, dan komersial.

## Pengujian aktual

Semua uji memakai Chromium headless terhadap build produksi dan mengoperasikan UI, bukan memanggil fungsi internal untuk membuktikan alur.

| Rangkaian | Hasil |
| --- | --- |
| Putaran 1 A–K | PASS, tanpa error konsol |
| Putaran 2 TES 01–11 | PASS, tanpa error konsol |
| Putaran 3–6 | PASS untuk P3, P4, P5, P6, dan P25K |

Uji terintegrasi mengganti buku harga dan memulihkan total, menyalin AHSP, menerapkan BBS, mendeteksi revisi model, menyinkronkan QTO tanpa menambah pekerjaan (125 tetap 125), membuka CPM/dependensi/kalender/histogram, memeriksa EVM/opname/termin/cash flow, membuat snapshot, mengekspor workbook, dan mengimpor paste ke proyek kosong.

Benchmark terakhir pada lingkungan ini: 25.000 pekerjaan / 25.100 baris, bangun 37 ms, hitung pertama 49 ms, hitung ulang 96 ms, data 3.565 KB, halaman siap sekitar 891 ms, dan virtualisasi hanya merender 21 baris saat gulir di tengah. Angka ini hasil satu lingkungan headless, bukan janji performa semua komputer.

## Simulasi dan belum selesai

- Model bawaan, buku harga, harga dasar, progres contoh, dan biaya contoh adalah data sintetis berlabel. Mereka membuktikan alur dan perhitungan, bukan harga pasar atau proyek nyata.
- Belum ada koneksi langsung ke proses Revit. Jalur yang tersedia adalah JSON konektor dengan elemen dan dimensi.
- IFC STEP baru membaca metadata entitas. Triangulasi geometri, property set lengkap, unit proyek IFC, dan relasi spasial memerlukan adapter desktop.
- Kurva S, histogram, dan biaya rencana memakai distribusi linear di dalam aktivitas. CPM memakai minggu proyek; kalender menentukan tanggal dan hari kerja, tetapi belum melakukan resource leveling otomatis.
- Workbook `.xls` adalah SpreadsheetML multi-sheet yang dibuka Excel; PDF memakai dialog cetak browser. Biner XLSX/PDF native belum dibuat.
- Penyimpanan browser dan snapshot bukan transaksi atomik berkas desktop. Kuota browser tetap batas nyata untuk model besar.

## Menuju produksi desktop Windows

1. Bungkus UI dengan Tauri dan pindahkan `domain/compute.ts` serta validasi ke mesin Rust R17 melalui satu adapter berversi.
2. Simpan proyek sebagai SQLite/berkas transaksional dengan migrasi skema, jurnal, backup atomik, dan pengujian pemulihan setelah crash.
3. Buat add-in Revit yang mengekspor skema JSON yang sudah diterima aplikasi, lalu tambahkan koneksi lokal dan sinkronisasi inkremental berdasarkan UniqueId.
4. Gunakan pustaka IFC matang untuk geometri dan property set; jangan memperluas parser STEP sederhana ini menjadi mesin geometri.
5. Validasi buku harga dan AHSP dengan sumber berlisensi, lalu uji estimator pada proyek nyata dan layar kantor sebelum mengunci default.

## Menjalankan

```sh
npm install
npm run build
npm run start
```

Tidak ada database eksternal, `DATABASE_URL`, login, atau API online yang dibutuhkan. Uji berada di `tests/skenario.cjs`, `tests/skenario2.cjs`, dan `tests/skenario6.cjs`; tangkapan layar ada di `docs/bukti/`.
