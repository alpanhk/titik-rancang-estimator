# Antrean kerja agen · NEXT R2

**Mulai dari P0.1.** Tiap bagian merupakan satu tugas siap diambil. Buat cabang dari `codex/next-r2-master-harga` per tugas, lalu gunakan [format serah terima](SERAH-TERIMA.md). Jalankan [pemeriksaan utama](README.md) dan [kontrak data](KONTRAK.md). Jangan mengerjakan perluasan P1/P2 saat P0 masih terbuka tanpa penugasan khusus.

## P0.1 · Master sumber daya lokal

Cabang `r2/p01-master`. Masukan sintetis di `next/tests/r2/mapping-cases.json`. Hasil harus bisa digunakan pengembang P0.2 tanpa data privat.

- [ ] Buat `tools/catalog/schema.sql`, `build_pilot.py` dan `test_pilot.py`. Uji dua kali impor, kode sama dengan spesifikasi berbeda, indeks wilayah–periode dan sumber tidak lengkap. Simpan jejak sumber. Gunakan SQLite standar Python 3.13.
- [ ] Buat `studio/src-tauri/src/national.rs` dan daftarkan di `main.rs`. Gunakan rusqlite 0.34 seperti R17. Batasi ke paket terdaftar yang lolos hash dan skema. UI tidak mengirim jalur bebas atau SQL. Buat `next_catalog_status`, `next_catalog_search` (maksimum 100 hasil) dan `next_catalog_detail`.
- [ ] Jalankan `python -m unittest discover -s tools/catalog` dan tes shell. Buktikan 3 identitas, 4 observasi, 2 wilayah, 3 analisis dan nol penggandaan. Paket hilang tidak boleh mematikan RAB manual.

## P0.2 · Pemetaan otomatis dan pengecualian

Cabang `r2/p02-prices` sesudah P0.1. Buat `next/src/adapters/national.ts`, `next/src/domain/catalogMatch.ts` dan `next/tests/r2/match.test.ts`.

- [ ] Tulis uji merah atas tujuh skenario kontrak. Implementasikan `resolvePrices`. Cakupan keputusan meliputi spesifikasi, unit, wilayah, periode, versi, kebijakan dan sumber. Tahan nol yang tidak dijelaskan, konversi ambigu dan padanan lintas wilayah.
- [ ] Kelompokkan pengecualian yang identik per pilihan pengguna. Prioritaskan yang menghambat terbanyak dalam RAB aktif. Satu keputusan cukup untuk SYN-A dan SYN-B pada bahan yang sama. SYN-C tidak ikut berubah.
- [ ] Tambahkan tes ke `test:r2`. Verifikasi tidak ada penggantian harga manual atau penetapan otomatis yang salah pada kasus negatif.

## P0.3 · Tabel RAB, keyboard dan tempel Excel

Cabang `r2/p03-rab` sesudah P0.2. Ubah `next/src/panels/RabDocument.tsx`, `rabActions.ts`, `gridIO.ts`, `PasteReview.tsx` dan `database.tsx`. Buat `CatalogReview.tsx` serta tes `next/tests/r2/entry.test.ts`.

- [ ] Reproduksi perbedaan pemilih sel yang membaca analisis proyek dengan tempel yang memeriksa AHSP_MAP bawaan. Satukan pencarian. Tampilkan delapan hasil cepat dan ambil rincian untuk pilihan aktif saja.
- [ ] Pratinjau lama → baru, sumber, satuan, dampak total, jumlah pekerjaan terdampak dan cakupan pilihan. Tawarkan pemeriksaan pengecualian dari panel samping, harga lokal dan lanjut sebagai draf. Hindari modal berulang.
- [ ] Uji ketik, tempel, panah, Tab, Shift+Tab, Enter, Esc dan Ctrl+Z. Pertahankan fokus, filter, rumus, ID, volume, posisi gulir dan kepadatan grid. Angka rata kanan dalam format Indonesia, status tidak mengandalkan warna. Uji skala Windows 100–150% pada 1366×768 dan 1920×1080. Ukur p95 ≤300 ms untuk 100 pencarian hangat dan pratinjau 100 baris ≤2 detik pada perangkat yang dicatat.

## P0.4 · Integritas RAB dan berkas

Cabang `r2/p04-snapshot` sesudah P0.3. Fokus di `next/src/domain/{types,compute,nextRequest,catalogProject}.ts`, `next/src/state/project.ts`, konverter N4, `studio/src-tauri/src/n2storage.rs`, `studio/next_compute` dan `studio/next_xlsx`.

- [ ] Simpan hanya dependensi yang dipilih dan jejak harga. Pertahankan skema lama 6. Uji migrasi salinan bila memerlukan skema baru. Uji pembatasan payload 8 MiB, 60.000 entri per koleksi dan proyek 64 MiB tanpa pemotongan diam-diam.
- [ ] Uji revisi berubah, Ctrl+Z, redo, snapshot rusak, harga terkunci, manual, faktor simulasi, markup sekali dan pembukaan offline tanpa paket. Blokir final bermasalah sambil tetap mengizinkan simpan draf.
- [ ] Cocokkan subtotal pada layar, Rust, Excel fisik dan cetak PDF. Uji Windows asli dengan profil terpisah dan bukti batal/sukses/gagal tulis. Uji tiga estimator dengan tugas identik dan urutan manual/otomatis bergantian. Sasaran median waktu turun 30% tanpa kenaikan kesalahan. Laporkan bila pengujian manusia belum tersedia.

## Disiapkan untuk agen berikutnya

| Tugas | Batas kerja dan kriteria selesai |
|---|---|
| P1-A · Data | Di lingkungan privat, cocokkan bukti dan halaman sumber. Pertahankan keputusan terpisah untuk entri ditahan dan aktif. Perluas bertahap dari 3 ke 10 lalu 100 pekerjaan sesuai proyek, tanpa duplikasi. |
| P1-B · Penjelajah dan impor | Perluas pencarian dan riwayat. Pratinjau CSV dan cadangan Arena sebagai salinan. Sertakan laporan kehilangan data. |
| P1-C · Windows | Uji dialog non-RAB, 60 laporan, peningkatan versi, installer, portabel, pembaruan terputus dan rollback pada EXE yang sama. |
| P2 · Cakupan dan BIM | Tambah wilayah berdasarkan kebutuhan aktual. Uji silang berat tulangan dan saran pemetaan volume eksternal, tanpa mengganti kuantitas pengguna otomatis. |

Tugas yang memerlukan data asli hanya menggunakan data yang disediakan pemilik melalui lingkungan berizin. Laporkan hasil dengan contoh buatan atau agregat yang disetujui. Jangan unggah masukan aslinya.
