# 10  Integritas data, migrasi dan pemulihan

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Apa yang benar-benar tersimpan

Berkas TRE3 menggunakan SQLite dengan tabel versions. R17 membaca versi yang diminta atau ID tertinggi dan menetapkan revisi dari ID tersebut. Riwayat antarmuka di engine.rs mengambil maksimum 100 entri terbaru. Itu batas kueri, tidak berarti versi lebih lama sudah dihapus.

Penyimpanan mengambil transaksi segera, mengecek revisi terhadap versi terbaru, memisahkan geometri bacaan dari serialisasi, memeriksa versi berkas saat menulis ulang, membuat cadangan harian bila diperlukan, memasukkan versi baru serta melakukan commit. Sesudah itu nomor revisi objek memori diperbarui. Jalur simpan Studio menghapus status approved pada perubahan. Inspeksi tidak selalu memblokir simpan draf.

**Mengapa nomor berbeda.** Pengujian tujuh salinan menunjukkan nomor di dalam badan JSON terakhir satu lebih kecil dari ID basis data. H4 memiliki ID 4, JSON 3. Ini konsisten dengan urutan serialisasi. Jangan mengubah versi lama untuk menyamakan dua angka. Pemeriksa eksternal harus menggunakan ID baris. Masalah interaksi yang terpisah ialah Enter dilanjutkan Simpan dapat membuat dua versi.

## Model status yang diajukan

| Keadaan | Jaminan bagi pengguna | Jalan keluar |
| --- | --- | --- |
| Baru | Belum ada lokasi berkas. | Pilih lokasi saat menyimpan. Batal menjaga pekerjaan. |
| Sedang mengisi | Teks sel belum menjadi nilai resmi. | Enter memvalidasi atau Esc mengembalikan nilai lama. |
| Draf berubah | Perubahan ada dalam sesi. Jangan menyatakan aman sebelum draf berhasil ditulis. | Simpan, urung atau batalkan perpindahan. |
| Draf pemulihan tersedia | Salinan pemulihan lokal terverifikasi dan bertanggal. | Lihat beda, pulihkan sebagai salinan atau abaikan setelah konfirmasi. |
| Menyimpan | Target dan versi yang diminta terlihat. Jangan menutup editor hingga hasil akhir. | Jika penulisan sudah berlangsung, tunggu selesainya operasi. |
| Tersimpan | Berkas dan revisi baru sudah dikonfirmasi. Tidak ada edit setelah permintaan tersebut. | Tampilkan waktu, jalur dan nomor versi yang benar. |
| Dibatalkan | Tidak ada kegagalan teknis. Data belum komit tetap dapat dipilih. | Coba lagi atau kembali ke isian. |
| Gagal | Sebutkan penyebab yang diketahui. Bila status commit belum diketahui, jangan menjanjikan bahwa disk tidak berubah. | Periksa versi di disk, coba lagi dengan aman atau simpan salinan. |
| Konflik | Ada revisi lain yang lebih baru. | Bandingkan, muat ulang setelah pengamanan draf atau simpan sebagai. |
| Terbit | Dokumen keluaran menunjuk revisi, lingkup dan tanggal tertentu. | Perubahan sesudahnya menjadi revisi kerja yang berbeda. |

Rekomendasi untuk ditinjau ialah menyimpan edit ke draf lokal terpisah dan membuat versi berkas pada Simpan eksplisit. Jika pemilik mempertahankan simpan otomatis tiap transaksi, label harus menyatakan itu dan Simpan tanpa perubahan tidak boleh membuat versi ganda. Putuskan kebijakan sebelum menyentuh penyimpanan. Baseline jadwal tetap tindakan bisnis terpisah.

## Aksi yang membutuhkan keputusan pengguna

- Buang perubahan aktif, pulihkan versi, ubah sumber harga massal, ganti metode biaya, lepas tautan berpengaruh, hapus cabang, timpa keluaran, ubah model dan konversi format. Sebutkan objek, jumlah, nilai dan akibat yang tidak bisa diurungkan.
- Buka riwayat boleh dibaca tanpa mutasi. Pemulihan yang aman menghasilkan salinan baru. Jangan menyamakan nama berkas dan identitas dokumen. Simpan sebagai harus menjelaskan bahwa riwayat berkas lama tetap di sumber, sementara berkas baru dapat dimulai dari satu versi.
- Bedakan kunci tarif, status disetujui, pemeriksa, baseline dan izin file sistem. Uji kunci pada harga, analisis, penyuntingan volume, impor, duplikasi, aksi klasik dan Simpan sebagai. Jangan menyamakan label kunci dengan otorisasi identitas.

## Kegagalan dan pemulihan

| Gangguan | Respons yang harus diberikan | Pemeriksaan sesudahnya |
| --- | --- | --- |
| Disk penuh atau akses ditolak | Hentikan penulisan, simpan isian selama aman, pilih folder lain. | Bandingkan hash atau versi lama, lakukan pemeriksaan integritas dan baca ulang. |
| Folder Cadangan-5D tidak bisa ditulis | Sampaikan bahwa pencadangan menghalangi simpan. Jangan melewatinya diam-diam. | Proyek asli tidak berubah. Tawarkan Simpan sebagai pada lokasi sehat. |
| Dua sesi mengedit | Perlihatkan nomor lokal dan terbaru. Jangan mengganti revisi hanya agar transaksi diterima. | Buka hasil kedua sesi dan bandingkan perubahan. |
| Proses mati saat simpan | Pada pembukaan berikut periksa integritas dan komit terakhir dahulu. | Satu versi lengkap sebelum atau sesudah. Tidak ada gabungan dua versi. |
| File rusak atau baru | Tawarkan buka salinan yang sehat atau alat pembacaan yang sesuai. Jangan memuat demo diam-diam. | Tidak ada tulis ke sumber. Rekam penyebab dan jalur pemulihan. |
| Berkas dipindah atau drive hilang | Cari ulang, verifikasi nama, kode dan identitas. Simpan ulang jalur setelah sukses. | Daftar terakhir mengarah ke berkas benar dan tidak menghapus riwayat lain. |
| Operasi lambat dan klik ganda | Satu operasi aktif per target, hasil lama tidak menutup edit baru. | Tidak terjadi dua versi atau dua pekerjaan dari satu tindakan. |
| Gagal ekspor | Pisahkan hasil sementara dari hasil final dan pertahankan pilihan. | Dokumen lama tetap utuh. Buka file akhir hanya setelah periksa sukses. |
| Katalog berubah setelah pratinjau | Batalkan penerapan bila identitas, harga atau revisi berbeda. | Pemilihan dihitung ulang, harga kunci tidak ikut. |
| WebView atau profil baru | Berikan cara menemukan berkas, katalog dan preferensi dengan jelas. | Daftar kosong tidak disamakan dengan hilangnya berkas proyek. |
| Sesi model terputus | Putuskan kendali viewer, simpan sumber terakhir dengan label usia. | Perubahan manual tetap ada. Data lama tidak menimpa sesi yang lebih baru. |

## Migrasi dan kemampuan kembali

1. Inventarisasi versi aplikasi, hash GUI/CLI, versi skema, profil, konektor, lokasi sumber, cadangan dan kapasitas kosong. Pisahkan R13F, R17 dan kandidat. Hindari pengalihan pintasan produksi.
2. Bekukan salinan kerja dan manifest. Uji keterbacaan versi lengkap dan terbaru, kode, ID, sumber, jumlah, mata uang, pembulatan, harga terkunci, pilihan BIM, baseline serta opname.
3. Untuk bab kosong, usulkan struktur tersendiri dengan induk, ID dan urutan. Susun peta dari jalur lama. Tangani konflik nama, karakter pemisah dan cabang identik. Tolak migrasi tak dapat dibalik tanpa ekspor kompatibilitas yang telah diuji.
4. Buat hasil di berkas baru. Bandingkan per item dan total serta daftar hal yang tidak terwakili di versi lama. Pastikan pembaca lama menolak berkas yang akan kehilangan data bila ditulis.
5. Uji kembali ke aplikasi sebelumnya menggunakan cadangan yang belum ditransformasi. Migrasi lulus hanya bila rencana pemulihan telah dicoba, data dapat dibuka dan pekerjaan baru yang tak kompatibel tidak hilang diam-diam.
6. Uji upgrade, pembatalan, perbaikan instalasi dan uninstall pada sandbox yang berisi penanda nonproduk. Simpan bukti profil dan file yang tetap ada. Tanda tangan rilis dan identitas penerbit perlu pemeriksaan terpisah sebelum distribusi.

## Privasi dan retensi

Data proyek, workbook, harga pemasok, snapshot sesi, jalur terakhir, log dan gambar layar diperlakukan sebagai data kerja lokal. Simpan log terpisah dari dokumen bisnis. Tampilkan apa yang akan dibagikan dan samarkan nama proyek, jalur serta identitas pengguna. Jangan unggah otomatis. Retensi draf, cadangan harian, versi resmi, sesi geometri dan log diagnostik harus diputuskan terpisah. Sampai ditentukan, jangan menghapus cadangan lama secara otomatis.

**Bukti historis.** R17-Migrasi-Rollback.md melaporkan siklus sandbox. R17-E2E-Installer.md membedakan impor berkas baru dari simpan di tempat. Ringkasan QA final dan laporan rilis mempunyai cakupan berbeda. Satu hasil uji instalasi tidak membuktikan seluruh kondisi pemulihan di atas.

## Pemeriksaan tingkat berkas untuk perubahan harga

Pada catalog.rs bagian apply_rates, aplikasi membaca ulang proyek, mengecek revisi dan menghitung ulang pratinjau. Terdapat penulisan berkas Harga-r… dalam Cadangan-5D untuk keadaan sebelum perubahan. Karena cadangan ini dibuat sebagai berkas baru, jangan menganggap seluruh histori asal ada di dalamnya. Uji pemulihan melalui pembacaan jumlah versi, HSD, analisis dan total lama. Pisahkan cadangan perubahan harga dari cadangan harian saat memilih waktu pemulihan.

Untuk pemulihan data sumber lama yang berisi geometri, verifikasi dua lingkup berbeda. Pertama versi terbaru tidak memuat edge viewer. Kedua seluruh histori bersih hanya bila memang itu sasaran penyalinan baru. Jangan menghapus histori lama semata-mata agar pemeriksaan versi terbaru terlihat lulus.

---

[Sebelumnya](09-BIM.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](11-Pengujian.md)

