# 04  Perjalanan pengguna dan alur kerja

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Cara menilai perjalanan pengguna

Mulai dari tujuan yang diucapkan pengguna. Catat langkah pertama, berapa kali meninggalkan tabel, tindakan yang salah, pertanyaan yang muncul, hasil nominal, dan lokasi terakhir setelah kembali. Setiap alur berikut merupakan spesifikasi sasaran. Urutan tombol aktual R17 bisa berbeda.

## Perjalanan utama

| Alur dan pemicu | Jalur normal | Pengecualian dan hasil akhir |
| --- | --- | --- |
| J01 • Pertama kali | Buka Studio, pilih Baru, isi nama, mulai kosong, lihat identitas proyek lalu RAB kosong. | Jika aplikasi menemukan draf pemulihan, bedakan tanggal pemulihan dan berkas terakhir. Jika batal, tetap di halaman awal. |
| J02 • Gunakan acuan | Pilih nama dan lokasi, pilih acuan, cari wilayah dan periode, lihat jumlah HSD/AHSP serta contoh harga, buat salinan. | Bila hanya HSD tersedia, tawarkan pustaka analisis kompatibel. Jika sebagian cocok, tandai campuran. Jangan membuat proyek lain ketika kembali. |
| J03 • Buka proyek | Cari nama atau kode, periksa lokasi dan revisi, buka, pulihkan baris terakhir. | Berkas dipindah memberi pilihan Cari berkas. Versi lebih baru diberi informasi. Berkas salah tidak diganti contoh. |
| J04 • Impor Excel | Pilih salinan, lihat lembar dan pola, petakan kolom, tinjau paket dan galat, cocokkan rekap, buat draf proyek. | Jika sumber tak sesuai pola, izinkan pemetaan terbatas atau berhenti. Draf tidak menimpa Excel. Simpan laporan asal baris. |
| J05 • Susun kerangka | Buat Persiapan dan Struktur, pilih Struktur, tambah Struktur bawah, atur nomor, simpan dan buka ulang. | Nomor bertabrakan memunculkan usulan. Batal subbab tidak menghilangkan pilihan induk. Bab kosong bernilai subtotal nol tanpa item palsu. |
| J06 • Harga langsung | Pilih bab, tambahkan pekerjaan, ketik uraian, satuan, volume, harga dan sumber. Lihat jumlah lalu terapkan. | Harga belum diketahui dapat ditandai belum lengkap. Angka salah tetap di bidang. Enter kedua tidak menggandakan pekerjaan. |
| J07 • AHSP | Pilih Cari AHSP di sel, ketik galian, cek sumber dan satuan, tinjau komponen, pilih, periksa dampak. | Analisis tidak tersedia menawarkan impor atau harga langsung. Satuan berbeda menghentikan penerapan dan memberi pilihan kompatibel. |
| J08 • Tempel | Pilih tujuan, tempel blok, identifikasi header, petakan kolom dan baris, terapkan sekali. | Kode ganda, formula dan angka ambigu ditandai per baris. Batalkan seluruh batch atau pilih sebagian secara eksplisit. Laporkan baris yang dilewati. |
| J09 • Rincian manual | Buka volume, tambah lokasi, isi dimensi dan pengurang, periksa satuan, jumlah dan presisi, terapkan. | Sumber model lama tetap terlihat. Jika ada koreksi, tanyakan apakah mengganti atau melepasnya. Alokasi minggu yang terpengaruh tampil sebelum terapkan. |
| J10 • Pembesian | Pilih pekerjaan kg, tambahkan mark, segmen, diameter dan jumlah. Periksa massa dan panjang pembelian. | Bila unit atau profil salah, tandai mark. Sisa potong dan susut tidak otomatis menambah massa kontrak. |
| J11 • Survei harga | Buka HSD proyek, pilih sumber, masukkan tanggal dan harga, lihat pekerjaan terdampak, bandingkan dan terapkan. | Jika terkunci, tampilkan alasan dan kewenangan. Konflik revisi mengharuskan pratinjau baru. Master asli tetap utuh. |
| J12 • Model baru | Pilih dokumen dan lingkup, ambil data, pilih metode, lihat kelompok dan anggota, petakan pekerjaan dan tinjau hasil. | Tidak ada model tidak menghentikan pekerjaan manual. Salah satuan atau sesi menahan transfer yang bermasalah. |
| J13 • Model berubah | Hubungkan sesi, tinjau bertambah, berubah, hilang dan ambigu. Sorot sumber, pilih baris, konfirmasi selisih. | Tautan hilang tidak diartikan volume nol. Jaga koreksi manual dan versi sebelumnya sampai ada keputusan. |
| J14 • Periksa | Klik jumlah masalah, filter biaya atau volume, buka item, perbaiki, kembali ke daftar. | Masalah tidak dihapus karena disembunyikan. Perbaikan menghitung ulang dan menyisakan temuan belum selesai. |
| J15 • Terbitkan | Pilih paket, konfirmasi berkas dan revisi, periksa halaman, nama, format dan lokasi. Buka hasil. | Jika data berubah, cabut pratinjau lama. Batal tidak menghasilkan berkas setengah jadi. Draf diberi tanda jelas. |
| J16 • Jadwal | Masukkan alokasi per minggu, cek sisa dan pekerjaan tanpa biaya, tetapkan nama acuan dan pemeriksa. | Jadwal parsial boleh disimpan sebagai kerja. Baseline baru membutuhkan verifikasi dan tidak menimpa baseline sebelumnya. |
| J17 • Opname | Pilih baseline, pekerjaan, minggu, isi tambahan volume, bukti dan pemeriksa. Tinjau progres dan deviasi. | Minggu ganda atau kelebihan volume diblokir. Koreksi melalui tindakan khusus yang mempertahankan jejak. |
| J18 • Pengadaan | Pilih periode, tinjau kebutuhan terurai, stok dan pesanan, periksa kemasan serta jadwal. | Jika cakupan parsial, tandai nilai yang belum masuk. Pembaca harus melihat batas data sebelum menggunakan daftar. |
| J19 • Perubahan kontrak | Bandingkan versi dengan baseline, pisahkan pekerjaan tambah-kurang dan dampak harga, tinjau, simpan revisi kerja. | Perubahan kode tidak otomatis dianggap item baru bila ID sama. Penerbitan dilakukan terpisah. |
| J20 • Pulihkan | Buka riwayat, pilih waktu, pratinjau perbedaan, pulihkan ke berkas baru, bandingkan dengan asal. | Jika cadangan rusak, pilih versi lain. Tidak ada penulisan ke satu-satunya sumber yang masih dapat dibaca. |
| J21 • Akhir proyek | Periksa identitas dan status, kumpulkan RAB, revisi, sumber, baseline, hasil, pengecualian dan manifest. | Coba buka ulang secara luring, tanpa model tersambung. Identitas sumber masih terbaca, viewer tidak mengambil model lain. |

## Tiga perjalanan yang menjadi syarat awal

### Estimator manual, dari proyek kosong sampai simpan

Mulai dari profil kosong tanpa membuka Model. Buat dua bab dan satu pekerjaan dinding 2,5 m² dengan harga Rp120.000. Jumlah yang muncul Rp300.000. Ganti ke 3 m² sehingga jumlah Rp360.000. Urung satu kali, pastikan kembali ke Rp300.000 lalu ulangi. Masuk ke Harga dan kembali. Identitas, nominal, posisi dan pilihan harus masih dikenali. Batal saat memilih lokasi simpan tidak boleh menutup isian yang belum aman.

### Pemeriksa biaya, perubahan sumber

Gunakan salinan Dinding. Total awal Rp2.550.000. Ubah volume item Rp120.000 dari 2,5 menjadi 3 sehingga total Rp2.610.000. Pindah ke CAT-01 seharga Rp50.000 per m². Tinjau selisih minus Rp210.000 dan hasil Rp2.400.000. Lihat satu kode dipakai dua pekerjaan. Ekspor hanya setelah revisi yang dipilih cocok.

### QS model, empat anggota

Siapkan data uji berisi empat elemen dalam satu kelompok. Pilih satu untuk inspeksi, kembali ke kelompok, sorot seluruh anggota, kirim subset dua, lalu telusuri hasil RAB. Bila sumber menjadi lama di tengah proses, hasil sementara dibatalkan dan pilihan tetap dapat diperiksa. Langkah ini merupakan uji yang direncanakan, belum dijalankan pada RVT.

## Ukuran yang direkam

Pisahkan jumlah klik dari jumlah keputusan yang tidak dimengerti. Catat waktu aktif, menunggu aplikasi, langkah mundur, kembali ke menu yang sama, kebutuhan bantuan dan keberhasilan menjelaskan hasil. Jangan menilai tugas cepat sebagai berhasil bila pengguna salah proyek, salah satuan atau keliru membaca total.

## Pembanding alur CIVIL STUDIO Excel RAB V2.5

Gunakan penanda waktu dari [perbandingan video sebelumnya](../Perbandingan-Civil-Studio-25-dan-Estimator-R17.md) untuk menilai seberapa mudah pengguna mencapai hasil yang sama. Rekaman berdurasi 08:19 memperlihatkan tindakan dan keluaran tertentu. Berkas kerja asli CIVIL STUDIO tidak tersedia untuk memeriksa rumus, sumber harga atau kinerja.

| Waktu dan alur | Yang terlihat atau terdengar | Keputusan untuk Estimator dan cara membuktikannya |
| --- | --- | --- |
| 01:00–01:13 • J01–J02 | Pilihan templat, harga, biaya dan kalender. | Dahulukan nama dan pilihan sumber. Buka kalender saat menyusun jadwal. Uji T01–T04 dari profil bersih, dengan serta tanpa master. |
| 01:26–02:05 • J07 | Pengguna mencari galian, memilih analisis dan melihat daftar kustom. | Sediakan pencarian dari baris terpilih. Pastikan satuan, koefisien dan dampak langsung terlihat serta fokus kembali. Lihat T21–T24. |
| 02:16–02:31 • J11 | Pembaruan harga satu item atau seluruh kelompok. | Tampilkan jumlah item berubah dan harga terkunci sebelum konfirmasi. Uji T25–T26 dengan sumber yang telah berganti. |
| 02:44–03:40 serta 07:20 • J09 | Ilustrasi dimensi dan beberapa bagian volume. | Dahulukan input bagian yang terbaca dan bisa dibatalkan. Pakai contoh ukur di bawah untuk T34. Pustaka ilustrasi masuk keputusan D09. |
| 04:22–05:04 • J16 | Analisa Teknik menampilkan koefisien, tenaga, hari dan bahan. Narasi menyebut rekomendasi tenaga. | Bedakan orang-hari, ukuran regu dan hari efektif. T46 menguji perubahan durasi dengan volume tetap. Usulan regu otomatis memerlukan D09. |
| 05:20–05:46 • J16–J17 | Minggu awal, bobot, durasi dan Kurva S. | Pertahankan jadwal, baseline dan realisasi yang terpisah. Uji T43–T44 dengan perubahan sesudah baseline dibekukan. |
| 05:54–07:02 • J18 | Rekap bahan, alat dan tenaga. | Perlihatkan jumlah pekerjaan yang dapat diuraikan sebelum daftar kebutuhan. Uji T29–T30 serta T45 pada proyek campuran dan harga langsung. |
| 07:10–07:28 • J15 | Pemilihan lembar dan kertas saat ekspor. | Tampilkan isi paket dan hasil cetak. Pada T31–T32 dan T57, cocokkan total serta referensi antarlembar setelah sebagian lembar dikeluarkan. |
| 07:52 • J02 | Klaim promosi tentang cakupan wilayah dan pustaka. | Ukur kode unik, tahun, sumber, satuan dan kelengkapan yang benar-benar tersedia pada proyek. Uji T24–T26. Cakupan nasional belum diverifikasi. |

**Contoh uji dari video.** Masukkan 64,5 × 1 × 1 dan 49,55 × 0,85 × 1 sebagai dua bagian. Nilai hitung 106,6175 m³ tampil 106,62 m³ bila dipilih dua desimal. Buka ulang, periksa angka tiap bagian dan ubah hanya bagian kedua. Ulangi dengan sumber BIM pada lokasi yang sama untuk memeriksa peringatan hitung ganda dalam T39.

**Batas keputusan.** Prinsip yang diambil adalah tindakan dekat dengan data dan ringkasan yang bisa ditelusuri ke masukan. Warna sel, jumlah templat dan kepadatan formulir pada contoh tidak dijadikan tolok ukur keberhasilan. Gunakan pengamatan tugas di dokumen 11 untuk memeriksa kemudahan kerja.

---

[Sebelumnya](03-Navigasi.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](05-Sistem-Desain.md)

