# 03  Arsitektur informasi dan peta navigasi

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Keputusan struktur yang diajukan

Pisahkan navigasi dari tindakan. Saat tidak ada proyek, tampilkan Baru, Buka, Impor dan Terakhir. Setelah masuk, nama proyek selalu menunjukkan cara kembali ke daftar. Sediakan satu menu berkas, ruang kerja RAB, Harga, Jadwal, Model dan Laporan. Analisis biaya diakses dari RAB dan kebutuhan dari Jadwal melalui rujukan ke tampilan yang sama. Bantuan tetap tersedia lewat menu dan F1. Uji apakah label Model atau BIM lebih mudah dikenali.

Usulan ini merampingkan gagasan sembilan menu sejajar sebelumnya. Menampilkan seluruh departemen sekaligus berisiko mengulang masalah R17. Istilah Database tetap tersedia di Harga dan pengelolaan pustaka, dengan pembeda harga proyek dan acuan.

## Peta dari R17 ke tujuan

| Akses R17 | Tujuan tunggal usulan | Aturan kembali |
| --- | --- | --- |
| Hal. 0 Ringkasan | Proyek › Ikhtisar | Buka saat diminta. Kartu biaya menuju angka terkait, tanpa panel pada halaman masuk. |
| Hal. 1 Volume & pemetaan | RAB › Rincian volume dan Model › Daftar kuantitas | Input manual tidak perlu model. Dari elemen kembali ke pekerjaan asal. |
| Hal. 2 Harga & AHSP | Harga › Harga dasar atau AHSP proyek | Simpan filter masing-masing. Pencarian dari baris mengembalikan kode ke baris itu. |
| Hal. 3 RAB dan BoQ lama | RAB › Pekerjaan atau Rekap | Hanya satu editor pekerjaan. Rekap kembali ke bab dan pilihan asal. |
| Hal. 4 Jadwal & progres | Jadwal › Rencana atau Realisasi | Tampilkan identitas baseline dan minggu aktif. |
| Hal. 5 Pusat dokumen | Laporan › Pemeriksaan atau Terbitkan | Pilih masalah, perbaiki, kembali ke daftar yang sama dengan hasil diperbarui. |
| Hal. 6 Daftar proyek | Berkas › Terakhir dan Proyek › Identitas | Ubah identitas pada berkas yang disebut, tanpa berpindah proyek diam-diam. |
| Hal. 7 Integrasi Revit | Model › Koneksi dan Sumber | Putus hanya koneksi bila diminta. Jangan hapus kuantitas tersimpan. |
| Alat 0, 1 | Indeks alat dan Proyek › Pengaturan | Indeks berisi tautan ke tujuan yang sama. |
| Alat 2, 5, 11 | Editor pekerjaan, editor AHSP dan daftar besi | Satu identitas pekerjaan dan cakupan perubahan per formulir. |
| Alat 3, 10, 15 | Model › Koneksi, Pemetaan, Ambil | Baca sumber, pilih cakupan, pratinjau, lalu kembali ke RAB. |
| Alat 4, 13, 14 | Harga › Pustaka, serta Berkas › Baru dari acuan | Teruskan nama proyek dan periode. Kelola master tidak mengedit proyek aktif. |
| Alat 6, 7, 12 | Jadwal › Opname, Kebutuhan, Perubahan | Tunjukkan perbedaan revisi berjalan dan acuan. |
| Alat 8, 9 | Laporan › Cetak jilid dan Berkas › Riwayat | Cetak dan pemulihan menyebut versi asal. |
| Klasik 0–12 | Berkas › Kompatibilitas › Editor klasik | Luncurkan hanya pada berkas tersimpan yang jelas. Muat ulang terkontrol sesudah perubahan. |
| Info, Panduan, Ruang kerja | Bantuan, Info berkas, Berkas › Pilih proyek | Seluruh dialog kembali ke pemicu yang dapat difokuskan. |

## Nasib 22 perintah bilah RAB

| Perintah saat ini | Penempatan | Ketentuan |
| --- | --- | --- |
| Urung, Ulangi | Bilah RAB | Hilangkan salinan di footer. Beri nama operasi berikut dan alasan nonaktif. |
| Tambah subbab, Item | Tambah bab, Tambah pekerjaan | Subbab dari konteks induk. Pintasan membuka formulir yang sama. |
| Duplikat, Duplikat ke grup | Klik kanan › Salin pekerjaan | Pilih tujuan. Jangan menggandakan UID, bacaan dan histori. |
| Total RAB | Total bawah dan RAB › Rincian biaya | Bedakan biaya langsung, pajak, tambahan, pembulatan dan hasil. |
| Harga AHSP | Sel Analisis atau pilih sumber di editor | Tampilkan harga proyek dan sumber sebelum memilih. |
| Tempel Excel | Tempel dan Ctrl+V dari tabel | Dari teks biasa tetap tempel sebagai teks. |
| Simpan | Bilah berkas dan Ctrl+S | Tidak ada perintah simpan dengan lingkup tersembunyi. |
| Cari | Satu kolom pencarian | Ctrl+F masuk ke sana, Esc mengembalikan fokus. |
| Audit kuantitas, Cakupan | Pemeriksaan › Volume dan Cakupan | Satu daftar dengan kategori. Tautkan ke sel asal. |
| Panel model | Model › Tampilkan di samping | Dibuka saat diminta, bisa ditutup tanpa keluar proyek. |
| Harga lama | Harga proyek | Hilangkan istilah internal. |
| Pemetaan Revit, Integrasi Revit | Model › Pemetaan dan Koneksi | Saat dipicu dari pekerjaan bawa identitas target. |
| Edit lama | Rincian pekerjaan | Pastikan semua tab lama memiliki pengganti sebelum pelepasan. |
| Jadwal, Dokumen/Ekspor | Ruang Jadwal dan Laporan | Ekspor cepat dan pusat laporan memakai pemeriksaan yang sama. |
| Daftar proyek | Berkas › Terakhir | Indikator proyek aktif membuka daftar ini. |
| Mode lama | Kompatibilitas selama transisi | Kontrol tetap dapat ditemukan tanpa diduplikasi. |

## Cara memulihkan konteks

1. Identifikasi dokumen berdasarkan berkas dan identitas sesi untuk draf baru. Nama proyek saja tidak cukup. Simpan halaman, tab, kode dan ID internal, induk, kolom, pencarian, filter, pengurutan, lipatan, posisi gulir dan panel yang pengguna buka.
2. Saat berpindah, selesaikan validasi editor. Bila tidak valid, fokus tetap di sana. Jika ada perubahan yang belum diterapkan, tawarkan Terapkan, Buang atau Batal dengan konteks.
3. Kembali menggunakan ID, bukan nomor halaman atau indeks tabel. Pulihkan tab dan filter, cari induk lalu gulir. Bila filter menutupi target, beri pilihan untuk menampilkannya sementara.
4. Jika baris dihapus, pilih induk terdekat yang masih ada dan umumkan perubahan. Jika revisi berkas lain lebih baru, validasi ulang pilihan. Saat salin sebagai proyek baru, jangan membawa antrean penyimpanan proyek lama.
5. Kembali dari penelusuran audit mempertahankan urutan masalah. Jika masalah selesai, pilih masalah berikut dan tawarkan kembali ke baris terakhir.

## Ketergantungan yang perlu dijaga

- main.tsx memegang navigasi, pemanggilan aplikasi dan konteks berkas. Pages.tsx merakit halaman dan Tools.tsx merakit alat. shellRoute.ts menormalkan tujuan. Jangan mengikat logika penghitungan pada posisi menu.
- RabWorkspace menghubungkan RabGrid, RabDetail, RabModel dan RabInput. RabEdit memvalidasi perubahan, RabStorage menyimpan preferensi, RabSync menyelesaikan penelusuran model. Sheet menangani gerak sel pada beberapa tabel.
- Bagian Tauri menghubungkan 25 nama perintah ke mesin biaya, katalog, berkas dan model. Relasi kejadian dinamis tidak selalu terlihat dari analisis impor. engine.rs mengelola validasi, jadwal dan versi, sementara lib.rs menghitung nilai.
- Halaman klasik berdasarkan src/main.rs mencakup Ringkasan, Data proyek, RAB & volume, Model Revit, Harga dasar, Analisis harga, Jadwal & progres, Kebutuhan, Dokumen, Riwayat, Pemetaan AHSP, Pembesian dan Kontrol 5D. Masing-masing memerlukan pembuktian padanan sebelum penonaktifan.

## Aturan penempatan fitur baru

Tentukan pengguna, keputusan, frekuensi, konteks dan tempat alami terlebih dahulu. Perintah khusus seleksi muncul pada seleksi relevan. Informasi yang hanya dibutuhkan pemeriksa masuk rincian atau laporan. Fungsi jarang tetap dapat ditemukan melalui menu bernama. Bila belum ada bukti kebutuhan, jangan menambah kontrol permanen.

## Peta perintah antara antarmuka dan mesin

Daftar ini berasal dari pendaftaran 25 perintah pada studio/src-tauri/src/main.rs. Ia membantu menemukan perubahan yang memengaruhi beberapa halaman. Ini bukan daftar izin untuk menjalankan perintah.

| Keluarga | Nama yang didaftarkan | Titik kendali |
| --- | --- | --- |
| Berkas | load, pick, blank, save, revision | Bedakan muat terakhir, pilih berkas, buat baru, tulis dan baca versi. Seluruhnya memperbarui konteks identitas tanpa mengira revisi dari nama. |
| Biaya dan progres | cost_preview, action | Pratinjau tidak mengubah proyek. Aksi freeze dan record mempunyai syarat berbeda dan memakai jalur simpan. |
| Keluaran | export_file, print_book, advanced | Periksa kelayakan cetak dan ekspor. advanced membuka editor lain dan membutuhkan identitas versi yang jelas. |
| Pustaka | library, save_library, archive_master, catalog | Bedakan baca pustaka, simpan versi dan status arsip. Jangan menerapkan harga saat hanya memilih sumber. |
| Masuk data | from_master, register_master, import_master, fetch_master | Membuat proyek berbeda dari mendaftarkan master. Impor lokal dan sumber daring mempunyai syarat yang berlainan. |
| Pembaruan | price_preview, apply_rates | Simpan pilihan, nilai harapan dan versi asal. Penerapan memerlukan pemeriksaan ulang. |
| Koneksi | snapshot, revit_action, revit_selection | Baca sumber, kirim permintaan dan terima seleksi hanya pada sesi yang sesuai. |
| Kuantitas cepat | quick_groups, quick_preview | Pertahankan hubungan antara anggota, subset pilihan, satuan dan pratinjau. |

Halaman klasik dan CLI memakai jalur tersendiri. files.rs mencantumkan impor, check, PDF AHSP, booklet A3, booklet, PDF, DOCX, demo, ekspor workbook serta BoQ. Jangan mengasumsikan semuanya tersedia pada menu utama. Uji format yang digunakan sebelum menghentikan editor lama.

---

[Sebelumnya](02-PRD.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](04-Alur.md)

