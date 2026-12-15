# 06  Spesifikasi layar dan dialog

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Cara membaca spesifikasi

L01–L50 adalah unit tugas. Beberapa berupa tab atau dialog di layar yang sama. Angka ini bukan permintaan membuat 50 halaman. Kolom acuan menyebut sumber terdekat, termasuk fungsi yang sekarang hanya ada sebagai lembar keluaran. Deskripsi perilaku merupakan rancangan sasaran. Ketersediaan aktual mengikuti dokumen 01 dan inventaris sumber.

Setiap tampilan memiliki keadaan awal, memuat, berisi, kosong, hasil pencarian nihil, salah input, operasi tertunda, berhasil, batal, gagal dan kembali. Model menambah keadaan tanpa koneksi, tidak lengkap dan usang. Pemeriksaan mengacu pada revisi yang ditinjau. Teks peringatan harus dapat disalin dan dibaca tanpa hover.

## Masuk dan data sumber

![Bukti R17, kondisi sebelum perubahan • Masuk dan data sumber](Bukti/N4-daftar-proyek.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L01 Pemilih proyek**. main, A01–02 | Baru, Buka, Impor, daftar terakhir. Contoh ditempatkan terpisah. Cari kode/nama, bandingkan jalur, buka versi terakhir. | Jalur hilang memberi Cari berkas. Batal tidak mengubah daftar. |
| **L02 Proyek baru**. Master, A03–04 | Nama wajib. Lokasi, tahun dan acuan dapat dilengkapi nanti. Mulai kosong atau pilih acuan. Konfirmasi tujuan dan periode. | Tanpa katalog, mulai kosong tetap aktif. Batal memulihkan proyek lama. |
| **L03 Informasi proyek**. Pages 6, Tools 1 | Kode, nama, alamat, pemilik, penyusun, pemeriksa, periode dan tanggal. Sunting identitas sambil melihat berkas aktif. Bedakan syarat draf dan terbit. | Nama dan alamat belum lengkap ditandai pada penerbitan. Berpindah memicu penjagaan editor. |
| **L04 Ringkasan**. main 0, A10 | Total, sumber, kelengkapan dan penghambat. Tren hanya bila datanya cukup. Pilih angka untuk menelusuri biaya dan masalah. | Proyek kosong menampilkan langkah pertama. Tanpa baseline tidak ada deviasi fiktif. |
| **L05 Impor workbook**. main, import.rs, A27 | Berkas, daftar sheet, pengenal format, rentang, hierarki dan mata uang. Pilih bagian, petakan kolom, cek total sumber, hasil dan selisih. | Format tak dikenal memberi pratinjau terbatas. Jangan menjalankan makro atau tautan. |
| **L06 Rekonsiliasi impor**. lampung.rs, A28 | Status per lembar, rincian, paket LS, sel warisan, referensi dan galat. Telusuri dari pekerjaan ke alamat sumber. Ekspor daftar pengecualian. | Selisih material menahan final. Membatalkan draf tidak mengubah workbook. |

## Ruang kerja utama

![Bukti R17, kondisi sebelum perubahan • Ruang kerja utama](Bukti/I1b-dialog-item.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L07 Tabel RAB**. RabGrid, A06–13 | Kode, uraian, AHSP, satuan, volume, HSP, jumlah. Identitas di atas dan total akhir di bawah. Tambah, edit, cari dan pilih. Panel bantu tertutup bila tidak dibutuhkan. | Kosong menuntun ke Bab atau Pekerjaan. Data tersaring tidak boleh ditindak sebagai pilihan aktif. |
| **L08 Bab dan subbab**. RabWbs, WbsModel, A14 | Induk, nama, nomor, urutan, jalur lengkap dan jumlah anak. Buat akar atau anak, pindah dan urutkan dengan pratinjau. | Tolak lingkaran dan nama bentrok dalam induk. Hapus cabang meminta pilihan pindah anak atau batal. |
| **L09 Tambah atau ubah pekerjaan**. RabWorkspace, Editor, A15–17 | Induk, kode opsional, uraian, satuan, volume, sumber harga dan asal. Terapkan setelah melihat HSP, jumlah dan dampak. Tambah berikut memakai induk yang sama jika dipilih. | Tidak ada volume bawaan diam-diam. Kesalahan atau batal simpan mempertahankan isian sampai pengguna membuangnya. |
| **L10 Detail baris**. RabDetail, A08 | Data, rincian, limbah dan sertifikat yang relevan. Nama dan kode aktif terlihat. Buka dari baris. Detail panjang dapat diperluas. Grafik ditempatkan di analisis. | Ketika pindah pilihan, selesaikan draf lebih dahulu. Tutup mengembalikan fokus. |
| **L11 Cari dan filter**. Find, RabGrid, A11–13 | Kata, kolom, kelompok, sumber, jumlah hasil dan status filter. Cari berikut, sebelumnya, buka induk sementara dan pulihkan filter. | Hasil nihil tetap membedakan ada data awal. Reset tidak mereset proyek. |
| **L12 Tempel Excel**. RabInput, A49 | Tujuan, deteksi pemisah, header, tabel asal dan pratinjau perubahan. Pilih kolom, tinjau valid dan ditolak, terapkan sebagai satu kelompok. | Teks formula tidak dijalankan. Konflik kode dan angka ambigu ditandai. Tidak ada penambahan sebagian secara diam-diam. |
| **L13 Rekap dan bobot**. Pages 3, BoqRab, A10 | Subtotal per bab, biaya langsung, tambahan, SMKK, dasar pajak dan total sesudah pembulatan. Buka subtotal untuk kembali ke baris. Nyatakan basis bobot. | Total nol memberi status bobot belum tersedia. Induk dan anak tidak dihitung dua kali. |

## Pemeriksaan dan kuantitas

![Bukti R17, kondisi sebelum perubahan • Pemeriksaan dan kuantitas](Bukti/N7-edit.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L14 Pemeriksaan kuantitas**. QsAudit, WbsAudit, A55 | Masalah menurut disiplin, ID pekerjaan, unit, sebab dan saran. Pilih temuan, fokus sel, perbaiki dan kembali ke temuan berikut. | Pemeriksaan balok tidak memenuhi pekerjaan cat. Temuan tak berlaku dibedakan dari lolos. |
| **L15 Cakupan biaya**. Cakupan, A29 | Nilai dan jumlah berdasarkan sumber manual, BIM, campuran, langsung dan terurai. Beralih nilai atau jumlah. Tampilkan sumber belum terverifikasi. | Nilai parsial disertai penyebut. Data bukan objek pajak tetap masuk biaya langsung. |
| **L16 Volume manual**. Volume, measure.rs, A34–35 | Lokasi, rumus, dimensi, jumlah, bukaan dan hasil per segmen. Tambah segmen, pilih bentuk atau ketik volume. Simpan bersama jejak perhitungan. | Unit tidak cocok atau hasil negatif ditolak sebagai hasil final. Dimensi tidak lengkap tidak diasumsikan satu. |
| **L17 Koreksi volume**. RabDetail, A35 | Manual, bacaan, jumlah sumber, koreksi aktif, alasan dan selisih. Pilih bersih, dimensi atau koreksi eksplisit. Lepas koreksi dengan pratinjau. | Konflik dibiarkan terbuka sampai diputuskan. Jadwal terdampak tidak boleh berubah tanpa penjelasan. |
| **L18 Daftar besi**. Editor 11, A36 | Mark, bentuk, profil, diameter, segmen, banyak, massa satuan, panjang dan massa. Kelompokkan profil, tinjau panjang stok dan sisa. Telusuri elemen asal. | Data kedaluwarsa dibedakan dari nol. Hasil kg tidak ditempel ke item m³. |

## Harga dan katalog

![Bukti R17, kondisi sebelum perubahan • Harga dan katalog](Bukti/I2-ahsp.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L19 Harga dasar proyek**. Pages 2, A23–25 | Kode, jenis, uraian, satuan, harga, sumber, periode dan kunci. Filter tenaga, material, alat, belum berharga. Tampilkan pekerjaan pengguna HSD. | Harga nol ditandai. Harga terkunci tetap bisa dibaca dan dibandingkan. |
| **L20 AHSP proyek**. Pages 2, RabInput, A21 | Kode, uraian, satuan, komponen, HSP dan jumlah penggunaan. Cari berdasarkan kode atau komponen, filter terpakai dan parsial. | Bedakan analisis unik dan pekerjaan terkait. Referensi putus mempunyai jalur perbaikan. |
| **L21 Pemilih AHSP**. RabInput, A22 | Pekerjaan tujuan, satuan, daftar kompatibel, rincian, harga lama dan baru. Cari, pilih, tinjau dampak rupiah dan terapkan pada pekerjaan aktif. | Tidak ada pilihan otomatis saat hanya ada satu hasil yang meragukan. Esc memulihkan sel. |
| **L22 Editor analisis**. Editor 5, A23–24 | Komponen per golongan, koefisien, pembagi, harga, jumlah dan tarif efektif. Tambah komponen, buat salinan khusus atau ubah bersama setelah melihat sebaran. | Komponen hilang, pembagi tidak sah dan kode duplikat memerlukan koreksi sebelum final. |
| **L23 Metode biaya**. CostMethod, CostReviewPanel | Tambahan pada AHSP atau proyek, SMKK, pajak, pengecualian dan pembulatan. Tampilkan contoh numerik dan selisih sebelum pengguna mengganti metode. | Jaga nilai lama sampai disetujui. Data historis tidak otomatis mengikuti metode baru. |
| **L24 Pilih master**. Master 13–14, A03 | Wilayah, tahun, periode, sumber, jumlah HSD/AHSP dan contoh harga. Pilih pustaka harga dan bila perlu basis analisis. Jelaskan salinan proyek. | Loading, tidak tersedia, filter kosong dan hanya harga mempunyai pesan berbeda. |
| **L25 Kelola pustaka**. Library, catalog.rs, A26 | Identitas, asal, tanggal, versi, status arsip dan validasi. Impor lokal atau sumber diizinkan, tinjau, simpan versi, arsip dan pulihkan. | Tanpa internet impor lokal tetap ada. Sumber tidak sah ditolak. Jangan tampilkan data sensitif URL. |
| **L26 Perbarui harga**. Master, prices.rs, A25 | Tabel lama, baru, delta, unit, konflik, sumber, item terdampak dan total. Pilih sebagian, tinjau ulang sesuai pilihan, terapkan pada revisi yang sama. | Masih ada harga lama bila sebagian. Tandai campuran. Cegah penerapan setelah data berubah. |

## Model dan kuantitas

![Bukti R17, kondisi sebelum perubahan • Model dan kuantitas](Bukti/B1-material.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L27 Koneksi model**. Bim, Pages 7, A38 | Nama file, model, waktu baca, sesi, lingkup dan status. Hubungkan atau pilih ulang sumber. Masuk secara manual tetap tersedia. | Tidak ada Revit memberi petunjuk singkat. Jangan membuka viewer kosong secara bawaan. |
| **L28 Ambil cepat**. QuickTakeoff, A37 | Sumber, fase, lingkup, metode, grup, jumlah anggota dan subtotal. Pilih kelompok atau subset, tentukan mapping, tinjau dan tambahkan ke RAB. | Ambigu tidak dipilih otomatis. Pratinjau kadaluarsa harus diulang. |
| **L29 Daftar kuantitas model**. RevitSchedule, A37 | Kategori, tipe, level, material, metode, parameter, kuantitas dan satuan. Pilih daftar elemen atau material. Kelompokkan, saring dan ekspor bukti pemilihan. | Parameter tidak tersedia diberi alasan. Agregasi tidak mencampur unit. |
| **L30 Aturan pemetaan**. RuleDesk, Bim, A39 | Prioritas, predikat, kategori, nilai parameter, unit, target dan jumlah calon. Coba aturan sebelum menerapkan. Tinjau tumpang tindih dan simpan versi aturan. | Dua aturan memenuhi objek yang sama menampilkan konflik. Pengecualian manual tetap terjaga. |
| **L31 Pohon dan properti**. ModelTree, ModelProperties | Induk model, link, kategori, tipe, ID, level, zona dan atribut. Cari identitas, pilih anggota, tampilkan sumber RAB terkait. | Nama sama dengan ID berbeda tidak digabung. Sumber hilang tetap dapat ditelusuri. |
| **L32 Viewer**. RabModel, RabViewer, ModelSpatial | Model, jumlah objek terpilih dan status kesegaran, kontrol tampilan. Isolasi, tampilkan semua, zoom, sorot dan kembali ke RAB. | Geometri tak tersedia membiarkan tabel aktif. Viewer tidak menyimpulkan volume dari garis tampilan. |
| **L33 Dampak sinkronisasi**. RabSync, A40 | Ditambah, berubah, hilang, lama, tidak cocok, nilai manual dan perubahan biaya. Tinjau anggota, pilih baris aman, terapkan, catat hasil dan arah kembali. | Bila model berubah lagi, batalkan pratinjau. Koreksi yang sudah ada tidak ditimpa diam-diam. |
| **L34 Panel Revit**. EstimatorPane.xaml, A41 | Dokumen aktif, lingkup, filter, link, tindakan baca serta tindakan tulis terpisah. Ambil volume, sorot, kirim, atau tinjau penambahan parameter 5D. | Dokumen keliru, batal transaksi dan parameter terlindungi dicatat. Simpan RVT keputusan terpisah. |

## Pelaksanaan dan kontrol

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L35 Jadwal pekerjaan**. Pages 4, Schedule | Pekerjaan, mulai, durasi, bobot dan alokasi per minggu. Isi manual atau distribusi lalu lihat jumlah dan sisa. | Alokasi negatif atau total berbeda menahan baseline. Volume belum lengkap tetap dapat dikerjakan. |
| **L36 Baseline**. Schedule, engine.rs | Nama, pemeriksa, revisi, total langsung dan daftar kesiapan. Tinjau dan bekukan sebagai acuan baru. Lihat daftar acuan lama. | Tanpa label, pemeriksa atau alokasi lengkap tunjukkan penghalang per item. |
| **L37 Opname**. Tools 6, A44 | Acuan, item, minggu, sisa, volume tambahan, pemeriksa dan bukti. Tampilkan progres sebelum dan sesudah lalu catat. | Entri ganda atau melampaui sisa ditolak. Batal tidak mengubah progres. |
| **L38 Kurva S**. Pages 4, export/plan.rs | Rencana, aktual, deviasi, minggu terakhir dilaporkan dan basis bobot. Pilih titik untuk melihat pekerjaan dan nilai penyusunnya. | Tidak ada laporan aktual berbeda dari kemajuan nol. Akses tabel tanpa grafik. |
| **L39 Kebutuhan dan regu**. Tools 7, A45–46 | Kode, unit OH atau unit teknis, kebutuhan total dan mingguan, cakupan. Buka pekerjaan penyumbang. Opsi simulasi hari efektif dan jumlah orang harus terpisah. | Tanpa analisis tidak muncul klaim nol pekerja. Pembulatan regu tidak menambah biaya diam-diam. |
| **L40 Pengadaan**. control.rs, lembar Pengadaan | Stok, sudah dipesan, kemasan, tenggang, kekurangan dan tanggal. Hitung kebutuhan pembelian, cek sumber dan pilih periode. | Alokasi belum lengkap menahan tanggal pasti. Jangan memesan aktual dari perhitungan. |
| **L41 RAP, termin dan arus kas**. export/plan.rs, A47 | RAB, biaya pelaksanaan, uang masuk atau keluar serta saldo per periode. Pindah periode, periksa asumsi realisasi dan nilai kumulatif. | Pisahkan data belum tersedia dari nol. Bedakan laporan keluaran dari editor yang sudah ada. |
| **L42 Kontrol perubahan**. Tools 12, control.rs | Acuan, nilai awal, kini, selisih, jenis, catatan dan persetujuan. Telusuri pekerjaan tambah, kurang, pindah dan ganti harga. | Tidak ada baseline memberi langkah pembuatan. Perubahan kode tidak menghapus histori ID. |

## Dokumen dan operasi berkas

![Bukti R17, kondisi sebelum perubahan • Dokumen dan operasi berkas](Bukti/A1-modal-ekspor.png)

| Layar dan acuan | Isi dan tindakan pengguna | Pengecualian dan batas |
| --- | --- | --- |
| **L43 Pemeriksaan akhir**. Pages 5, shellExport | Temuan pemblokir, peringatan, bukti telaah dan penanggung jawab. Buka sumber, perbaiki, kembali dan hitung ulang. | Tidak boleh menyatakan siap bila data tidak diperiksa. Pemeriksaan dokumen berbeda dari kepatuhan eksternal. |
| **L44 Pusat laporan**. Pages 5, A32 | Paket, daftar lembar, format, identitas, tanggal, revisi dan status. Pilih paket atau kustom, lihat halaman, simpan preferensi. | Dokumen tak tersedia menampilkan syaratnya. Paket mengubah pilihan tanpa menghapus data. |
| **L45 Dialog ekspor**. main, A30–32 | Nama berkas, lokasi, revisi, status, lingkup, jumlah dan nilai. Tinjau, pilih lokasi dan ekspor. Sukses menunjukkan hasil yang benar-benar dibuat. | Tolak timpa, tangani batal, berkas terkunci dan data berubah dengan cara berbeda. |
| **L46 Cetak jilid**. Tools 8, book.rs | Lembar tersedia, urutan, A3 atau A4, orientasi dan margin pratinjau. Pilih, periksa skala, buat PDF dan cocokkan hasil. | Pilihan kosong ditolak. Informasikan ketergantungan Excel. Opsi lain memerlukan validasi. |
| **L47 Riwayat revisi**. Tools 9, A19 | ID, waktu, catatan, total, sumber berkas dan perubahan. Bandingkan, buka sebagai salinan lalu pilih simpan dengan nama baru. | Versi lama tidak menimpa versi terkini. Riwayat lebih dari batas tampilan tetap dapat diminta. |
| **L48 Simpan dan pemulihan**. main, engine.rs, A17–20 | Lokasi, perubahan, revisi terakhir tersimpan dan draf pemulihan. Simpan, Simpan Sebagai, Buang perubahan atau Batal sesuai keadaan. | Kegagalan mengembalikan fokus dan input. Konflik menawarkan bandingkan atau buat salinan. |
| **L49 Kompatibilitas dan preferensi**. main, RabStorage, A51 | Versi, profil, bahasa angka, kepadatan, kolom, kompatibilitas dan pemulihan tampilan. Pulihkan preferensi saja. Buka klasik sesudah cek versi dan berkas. | Jangan menyalin draf ke sesi lain atau mereset pengaturan proyek ketika mereset tampilan. |
| **L50 Panduan dan informasi**. main, A55 | Panduan sesuai halaman, pintasan, identitas rilis, status konektor dan lokasi dukungan. Pilih topik atau kembali ke kontrol asal. Salin informasi diagnostik yang disamarkan. | Bantuan tetap tersedia luring. Tidak ada pengiriman laporan otomatis. |

## Kontrak tiga dialog yang paling berisiko

### L09 · Pekerjaan

Fokus pertama pada uraian atau pencarian bila dipanggil dari kolom analisis. Urutan induk, kode, uraian, satuan, metode volume, volume, metode harga, harga atau kode analisis, sumber dan jumlah. Bila kode otomatis bentrok, tawarkan usulan tanpa menimpa kode pengguna. Jika AHSP dipilih setelah harga langsung, simpan isian langsung sementara sampai keputusan akhir. Bila satuan berubah, tinjau ulang semua sumber. Selisih nilai ditampilkan sebelum terapkan. Konfirmasi tidak menghilangkan baris sebelumnya dari pandangan.

### L26 · Perubahan harga

Bekukan identitas sumber, periode, revisi dan daftar kode saat pratinjau. Ringkas perubahan per pekerjaan dan total setelah pembulatan. Memilih sebagian menghitung ulang lingkup tersebut. Data konflik tidak dianggap disetujui dengan tombol Pilih Semua. Bila harga lain berubah sebelum terapkan, tunjukkan perubahan baru dan minta keputusan ulang. Kembali ke baris masalah yang terakhir diperiksa.

### L45 · Ekspor

Judul mencantumkan format. Identitas proyek, revisi, jumlah pekerjaan, cakupan analisis dan nilai akhir tetap terlihat. Bedakan tindakan Perbaiki, Ekspor draf dan Ekspor final. Setelah dialog sistem dibatalkan, pengguna kembali ke pratinjau. Setelah gagal, pertahankan paket dan lokasi yang dipilih. Jika hasil berhasil, laporkan nama, folder, ukuran dan status. Hak menerbitkan dokumen eksternal tetap di tangan pengguna.

---

[Sebelumnya](05-Sistem-Desain.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](07-Interaksi.md)

