# Analisis tiga video untuk Titik Rancang Estimator

[Atlas PDF 54 halaman](Atlas.pdf) | [Atlas HTML mandiri](Atlas.html) | [Data analisis JSON](notes.json) | [Panduan Arena](../../ARENA.md)

**Panduan membaca untuk Arena** — 48 cuplikan dengan waktu, pengamatan dan rekomendasi. Fokus pertama untuk ruang kerja adalah [Open BIM Quantities pada 40:00](gambar/1-2400.jpg). Untuk memahami input, lihat [galian pada 02:58](gambar/0-178.jpg). Untuk hubungan jadwal, model dan biaya, lihat [Plexos pada 10:00](gambar/2-600.jpg).

Pengamatan berasal dari rekaman yang diberikan pengguna. Rekomendasi dan contoh uji adalah usulan desain. Perilaku aplikasi yang tidak tampak dalam rekaman perlu diuji tersendiri.

## 01 · Ruang kerja estimator — Satu baris sebagai pusat pekerjaan

CIVIL STUDIO membantu menjawab dari mana angka berasal. Open BIM Quantities memperlihatkan letak angka dalam struktur pekerjaan dan model. Plexos menambahkan kapan pekerjaan berlangsung serta bagaimana biaya dan tagihan dibandingkan.

**Rekomendasi utama** — Gunakan susunan Open BIM Quantities pada 40:00 sebagai acuan mode BIM. Untuk estimasi biasa, berikan lebar itu kembali ke tabel. Panel detail mengikuti pilihan pengguna tanpa menggeser tabel atau membuka halaman baru.

**Cara membaca** — Setiap lembar berikut memiliki satu rekaman layar, waktu sejak awal video, fakta yang terlihat dan usulan terpisah. Pada HTML, klik gambar untuk memperbesar. Gunakan pencarian browser untuk menemukan istilah seperti galian, balok atau kalender.

**Cakupan bukti** — Tinjauan visual berbasis sampel dari awal hingga akhir tiga rekaman, dengan pendalaman titik penting. Tidak mencakup transkripsi suara, pemeriksaan setiap detik atau pengoperasian aplikasi referensi. Cuplikan membuktikan keadaan layar. Mekanisme di baliknya perlu diuji terpisah.

**Batas pekerjaan** — Dokumen ini merupakan acuan desain. R17, proyek, basis data dan instalasi tetap tidak berubah. Pengaturan panel bebas, penyimpanan layout dan perilaku keyboard merupakan sasaran uji yang diusulkan.

## 02 · Keputusan desain — Susunan panel yang disarankan

Pertahankan satu jendela utama. Letakkan ribbon ringkas di atas, tab dokumen tepat di bawahnya, ruang kerja di tengah dan status penyimpanan serta total di bawah.

**Estimasi manual** — RAB memenuhi lebar dokumen. Navigator dapat disembunyikan. Letakkan AHSP dan Volume sebagai tab di bawah. Jika keduanya perlu dibandingkan, pisahkan berdampingan. Menutup detail mengembalikan tinggi ke tabel.

**Kuantitas BIM** — Mulai dengan kiri 61% berisi RAB dan area data di bawah. Kanan 39% untuk viewer beserta kontrol. Grafik opsional berbagi ruang bawah dengan detail. Di layar 1.280 piksel, hindari menambah kolom navigator permanen ketiga.

**Jadwal dan biaya** — Gunakan nama aktivitas di kiri dan Gantt atau biaya di kanan dalam baris yang sejajar. Daftar kontribusi objek dan model dapat dibuka di bawah. Hanya gunakan komponen yang memang ada pada R17 untuk simulasi pertama.

**Perilaku docking** — Tarik judul ke tepi panel untuk membagi ruang atau ke tengah untuk menggabungkan tab. Tampilkan bayangan tujuan sebelum dilepas. Esc membatalkan. Sediakan menu Pindahkan untuk pengguna yang tidak ingin menyeret.

**Keadaan terpisah** — Layout menyimpan posisi, rasio, tab dan visibilitas. Dokumen mempertahankan baris aktif, gulir, cabang terbuka dan draf. Proyek menyimpan transaksi bisnis. Reset layout hanya menyentuh kelompok pertama.

## 03 · Kontrak interaksi — Isi panel mengikuti pilihan

Aturan ini adalah usulan untuk prototipe. Gunakan data sintetis yang sama di semua panel. Pertahankan mesin bisnis R17 saat integrasi kelak.

**Proyek atau bab** — Tampilkan subtotal, daftar anak, grafik per kelompok dan cakupan sumber jika tersedia. Jangan tampilkan koefisien pekerjaan sebelumnya pada bab. Perintah Tambah bab harus tersedia saat tabel kosong.

**Baris pekerjaan** — Tampilkan jalur bab, kode analisa, nama, satuan, kuantitas, harga dan jumlah. Detail AHSP menampilkan komponen per satuan. Volume menampilkan rincian pembentuk kuantitas. Keduanya terikat pada ID baris yang sama.

**AHSP atau material** — Tunjukkan analisa dan daftar pekerjaan pemakai. Bedakan perubahan lokal satu item, perubahan analisa proyek dan perubahan master. Memilih material untuk ditinjau tidak langsung mengubah harga.

**Elemen model** — Tampilkan sumber, ID, properti terukur, satuan dan seluruh pekerjaan terkait. Jika tidak ada relasi, tampilkan alasan. Saat sumber tidak cocok, hentikan sorotan lama. Jangan mengambil geometri dari berkas proyek.

**Aktivitas jadwal** — Tampilkan kode aktivitas, rentang tanggal, kuantitas, dasar progres dan pekerjaan terhubung. Jika ada beberapa item, tampilkan daftar pemilih. Hindari melompat otomatis ke baris pertama.

**Draf yang sedang diedit** — Memindahkan panel mempertahankan nilai yang belum dikonfirmasi. Memilih pekerjaan lain tidak boleh memindahkan draf ke pekerjaan baru. Nyatakan status secara jelas sebelum pengguna menerapkan atau membatalkan perubahan.

## 04 · Contoh uji sintetis — Satu analisa, dua lokasi

Gunakan data ini untuk menguji identitas baris dan kontinuitas. Angka dibuat khusus untuk pengujian. Kode bab mengacu pada pola hierarki di rekaman kedua.

**Langkah 1 · Siapkan dua baris** — Di IV.2.1 buat item A bervolume 7 m³. Di IV.2.2 buat item B bervolume 3 m³. Keduanya memakai satu AHSP beton Rp1.000.000 per m³. Nilai awal kedua item Rp7.000.000 dan Rp3.000.000. Total Rp10.000.000.

**Langkah 2 · Pindahkan panel** — Pilih B, buka Volume dan AHSP. Tarik AHSP ke kanan, kelompokkan dengan Properti, lalu lepaskan kembali. B harus tetap terpilih dengan 3 m³. Panel AHSP menampilkan referensi bersama. Total tidak berubah.

**Langkah 3 · Periksa konteks** — Buka laporan lalu kembali ke tabel. Pilih A dan B bergantian dengan cepat. Panel harus berakhir pada pilihan terakhir. Tidak boleh ada volume A muncul pada B. Uji ulang tanpa koneksi model.

**Langkah 4 · Uji integrasi kelak** — Ubah B menjadi 4 m³. Total Rp11.000.000. Ubah harga analisa bersama menjadi Rp1.100.000 per m³. A menjadi Rp7.700.000 dan B Rp4.400.000. Total Rp12.100.000.

**Langkah 5 · Riwayat** — Urungkan harga sehingga total Rp11.000.000. Urungkan perubahan volume sehingga kembali Rp10.000.000. Perubahan layout tidak boleh masuk ke histori transaksi biaya. Jalankan pada salinan uji ketika integrasi disetujui.

## 05 · Kriteria penerimaan — Uji sebelum memilih desain Arena

Semua butir di halaman ini berstatus belum diuji. Jalankan pada kedua prototipe dengan data dan ukuran layar yang sama. Catat klik, dialog, hilangnya konteks, waktu dan bantuan yang dibutuhkan.

**W01 · Awal sederhana** — Tanpa BIM, pengguna dapat menemukan RAB, struktur bab dan cara membuka detail. Catat berapa baris serta kolom yang terbaca pada 1.280 × 720 dan 1.366 × 768.

**W02 · Beberapa panel** — Susun Navigator dan Database bertumpuk di kiri. Susun Properti dan Model di kanan. RAB tetap dapat digunakan. Gabungkan dua panel menjadi tab, lepaskan satu, ubah ukuran lalu dock kembali.

**W03 · Pemulihan** — Simpan layout Pribadi, muat ulang, periksa tab, rasio dan posisi. Kecilkan viewport, maksimalkan tabel lalu pulihkan. Semua kontrol harus tetap dapat dijangkau. Reset tidak mengubah data.

**W04 · Tidak kehilangan konteks** — Gulir ke tengah, buka dua cabang dan pilih satu baris. Beralih preset, buka rekap dan kembali. Cocokkan ID, posisi gulir, cabang, draf serta total. Batalkan drag dengan Esc.

**W05 · Keterlacakan** — Dari satu angka, pengguna dapat menemukan volume dan dasar harga tanpa menutup RAB. Dari model simulasi, pengguna dapat melihat pekerjaan terkait. Jika sumber tidak tersedia, panel menjelaskan kondisinya.

**Keputusan** — Gugurkan kandidat yang mengubah data saat panel dipindahkan, kehilangan draf, menyembunyikan panel tanpa cara pemulihan atau memerlukan model untuk menyusun RAB. Bandingkan efisiensi setelah syarat tersebut terpenuhi.

## A · CIVIL STUDIO

Rekaman Aplikasi Excel RAB V.2.5 by CIVIL STUDIO [720p].mp4 · 08:19

### 01:06 · Parameter proyek sebagai titik awal

![CIVIL STUDIO 01:06 · Parameter proyek sebagai titik awal](gambar/0-66.jpg)

**Terlihat di layar** — Setting RAB memuat nama berkas, template, wilayah harga, acuan AHSP, sumber harga, overhead, tanggal dan durasi. Lembar RAB masih tampak di belakangnya.

**Usulan untuk estimator** — Tampilkan ringkasan wilayah, tahun dan basis harga pada identitas proyek. Buka pengaturan lengkap hanya ketika diinginkan. Jangan mewajibkan BIM untuk mulai mengisi.

### 02:02 · AHSP khusus dan struktur biaya

![CIVIL STUDIO 02:02 · AHSP khusus dan struktur biaya](gambar/0-122.jpg)

**Terlihat di layar** — Contoh Sampel 2 memisahkan tenaga, bahan dan peralatan. Kolom kode, satuan, koefisien, harga satuan dan jumlah diikuti subtotal dan overhead. Ada komponen yang masih kosong.

**Usulan untuk estimator** — Panel analisa harus menjawab asal harga per satuan. Bedakan harga belum tersedia dari nol yang sengaja diisi. Pisahkan perubahan analisa proyek dari perubahan master.

### 02:20 · Menelusuri asal harga

![CIVIL STUDIO 02:20 · Menelusuri asal harga](gambar/0-140.jpg)

**Terlihat di layar** — Pencarian Pekerja, area Kota Semarang, pilihan sumber dan tabel uraian, satuan, harga, tahun, sumber. Label IKK BPS 2025 berdampingan dengan tahun 2026 di baris. Ada Apply dan Update All.

**Usulan untuk estimator** — Jangan menyimpulkan tahun berlaku dari nama daftar. Tampilkan tahun referensi dan tahun harga secara terpisah. Sebelum pembaruan massal, perlihatkan jumlah item dan selisih nilai.

### 02:58 · Galian dengan sketsa penampang

![CIVIL STUDIO 02:58 · Galian dengan sketsa penampang](gambar/0-178.jpg)

**Terlihat di layar** — Galian Tanah Pondasi Batu Kali-1 memakai P, L1, L2, T dan Q. Sketsa menjelaskan dua lebar. Sel kuning menunjukkan input. Rumus yang terbaca adalah P × (L1 + L2) ÷ 2 × T × Q.

**Usulan untuk estimator** — Letakkan sketsa, satuan, rumus dan hasil di panel Volume yang mengikuti baris. Contoh uji buatan dengan P 30 m, L1 0,60 m, L2 0,50 m, T 1 m, Q 1 menghasilkan 16,50 m³.

### 03:01 · Kembali ke nilai pekerjaan

![CIVIL STUDIO 03:01 · Kembali ke nilai pekerjaan](gambar/0-181.jpg)

**Terlihat di layar** — RAB menampilkan kode 1.2.1.1.1, harga Rp109.510, volume 16,5 m³ dan jumlah Rp1.806.919. Angka yang tampil jika dikalikan menghasilkan Rp1.806.915, selisih Rp4.

**Usulan untuk estimator** — Sediakan rincian presisi dan aturan pembulatan. Selisih tampilan belum membuktikan salah hitung. Video tidak memperlihatkan nilai dasar lengkap. Jangan menyalin selisih sebagai hasil uji wajib.

### 03:09 · Volume dari sumber lain

![CIVIL STUDIO 03:09 · Volume dari sumber lain](gambar/0-189.jpg)

**Terlihat di layar** — Data Volume Custom memisahkan pekerjaan, item, volume dan satuan. Contoh balok mencakup pembesian 500 kg, bekisting 100 m² dan pengecoran 20 m³.

**Usulan untuk estimator** — Satu objek fisik dapat menghasilkan tiga pekerjaan. Simpan item dan satuan terpisah. Tawarkan pilihan sumber yang jelas agar angka manual tidak ditambahkan lagi ke hasil BIM secara diam-diam.

### 03:26 · Lembar kerja sebagai pusat

![CIVIL STUDIO 03:26 · Lembar kerja sebagai pusat](gambar/0-206.jpg)

**Terlihat di layar** — Bab dan baris pekerjaan tampil bersama kode, harga, volume, satuan dan jumlah. Perintah pengaturan, pembaruan, cetak dan ekspor dikelompokkan di atas. Tab lembar terlihat di bawah.

**Usulan untuk estimator** — Ambil kepadatan tabel dan keterbacaan angka. Hindari deretan panjang tab sebagai satu-satunya petunjuk. Sediakan akses detail dekat baris dan daftar panel di Tampilan.

### 03:40 · Beberapa rincian membentuk satu volume

![CIVIL STUDIO 03:40 · Beberapa rincian membentuk satu volume](gambar/0-220.jpg)

**Terlihat di layar** — Urugan ditampilkan dengan kelompok dimensi berulang dan subtotal berwarna. Setiap bagian memperlihatkan hasil sendiri, sehingga asal total dapat ditelusuri.

**Usulan untuk estimator** — Sediakan rincian per lokasi atau segmen. Ketika sel volume disunting langsung, pastikan pengguna mengetahui apakah ia mengganti rumus atau hanya mengubah satu parameter.

### 04:50 · Operasi analisa teknik

![CIVIL STUDIO 04:50 · Operasi analisa teknik](gambar/0-290.jpg)

**Terlihat di layar** — Menu kecil di atas tabel mengumpulkan tindakan untuk analisa dan rincian. Lembar di belakang memuat pekerjaan, kode AHS, volume dan satuan.

**Usulan untuk estimator** — Kelompokkan tindakan menurut keluaran. Tampilkan kapan rincian terakhir dihitung dan apakah input berubah. Jangan paksa pengguna mengingat urutan beberapa tombol Generate.

### 05:46 · Keterlihatan tindakan

![CIVIL STUDIO 05:46 · Keterlihatan tindakan](gambar/0-346.jpg)

**Terlihat di layar** — Catatan pada sel meminta klik dua kali. Di kanan terlihat analisa tenaga dengan koefisien dan kapasitas. Petunjuk muncul di atas lembar kerja.

**Usulan untuk estimator** — Klik ganda boleh menjadi pintasan. Sediakan tombol Detail yang terlihat dan akses keyboard. Tunjukkan judul item aktif pada setiap panel agar perpindahan seleksi mudah dikenali.

### 05:55 · Biaya menurut jenis sumber daya

![CIVIL STUDIO 05:55 · Biaya menurut jenis sumber daya](gambar/0-355.jpg)

**Terlihat di layar** — Tabel menghubungkan uraian pekerjaan dan kode analisa dengan kolom biaya tenaga kerja, material dan alat.

**Usulan untuk estimator** — Sediakan sudut pandang biaya per pekerjaan dan per sumber daya dari transaksi yang sama. Rekonsiliasi biaya langsung sebelum overhead atau pajak supaya komponen tambahan tidak dihitung dua kali.

### 06:14 · Beban tenaga selama proyek

![CIVIL STUDIO 06:14 · Beban tenaga selama proyek](gambar/0-374.jpg)

**Terlihat di layar** — Rincian memuat durasi 120 hari, angka pekerja 1.331 dan rata-rata 12 per hari. Pembagian 1.331 ÷ 120 sekitar 11,09. Tampilan 12 konsisten dengan pembulatan ke atas untuk contoh ini.

**Usulan untuk estimator** — Jelaskan satuan orang-hari dan orang per hari. Kebutuhan rata-rata belum menentukan puncak kebutuhan. Jangan menjadwalkan dua belas pekerja setiap hari hanya dari rekap ini.

### 06:42 · Kebutuhan material

![CIVIL STUDIO 06:42 · Kebutuhan material](gambar/0-402.jpg)

**Terlihat di layar** — Daftar material memuat uraian, kuantitas pecahan dan satuan berbeda, antara lain kg, m³ dan lembar. Kebutuhan ditampilkan lintas pekerjaan.

**Usulan untuk estimator** — Pertahankan kuantitas analitis sebelum pembulatan pembelian. Kelompokkan berdasarkan identitas dan satuan yang cocok. Dari satu baris material pengguna perlu bisa kembali ke semua pekerjaan pemakainya.

### 07:00 · Kebutuhan alat

![CIVIL STUDIO 07:00 · Kebutuhan alat](gambar/0-420.jpg)

**Terlihat di layar** — Waterpass tercantum bersama durasi 120 hari dan jumlah alat. Catatan lembar membedakan estimasi rata-rata dari kebutuhan riil saat pelaksanaan.

**Usulan untuk estimator** — Bedakan biaya pemakaian, waktu penggunaan dan jumlah unit fisik. Dua pekerjaan serentak dapat memerlukan lebih banyak unit daripada rata-rata proyek.

### 07:10 · Rekap per kelompok

![CIVIL STUDIO 07:10 · Rekap per kelompok](gambar/0-430.jpg)

**Terlihat di layar** — Rekapitulasi RAB memperlihatkan identitas proyek, nama kelompok pekerjaan, nominal dan total. Informasi dimensi bangunan juga tampil di kepala dokumen.

**Usulan untuk estimator** — Pertahankan rekap yang ringkas. Sediakan penelusuran ke bab penyusun angka dan jalan kembali tanpa kehilangan posisi. Rekap adalah tampilan turunan dari proyek aktif.

## B · Open BIM Quantities

Rekaman videoplayback.mp4 · 45:20

### 00:30 · RAB kosong berdampingan dengan model

![Open BIM Quantities 00:30 · RAB kosong berdampingan dengan model](gambar/1-30.jpg)

**Terlihat di layar** — Judul menunjukkan Open BIM Quantities v2024.a. Bill of quantities masih 0,00. Model sudah terlihat. Ribbon memisahkan Add work section, Add item dan Add quantity detail line.

**Usulan untuk estimator** — Model tersedia tidak berarti biaya sudah terisi. Bedakan tindakan membuat bab, item dan rincian. Bab kosong harus dapat dibuat tanpa menambahkan pekerjaan fiktif.

### 03:00 · Meninjau elemen dalam konteks

![Open BIM Quantities 03:00 · Meninjau elemen dalam konteks](gambar/1-180.jpg)

**Terlihat di layar** — Sebagian elemen di sisi atas bangunan tampak berwarna kontras. Panel tampilan dan kategori berada di antara tabel dan bidang gambar.

**Usulan untuk estimator** — Pertahankan kamera ketika memilih baris. Sediakan tiga tindakan berbeda, yaitu sorot, isolasi dan fokus kamera. Jangan otomatis mengubah zoom setiap kali pengguna menelusuri tabel.

### 05:30 · Pustaka biaya

![Open BIM Quantities 05:30 · Pustaka biaya](gambar/1-330.jpg)

**Terlihat di layar** — Cost databases menampilkan DATA BASE MAKASSAR, hierarki kode dan daftar uraian dengan kolom angka. Layar ini menyediakan ruang lebih luas daripada daftar di dalam sel.

**Usulan untuk estimator** — Untuk memilih satu harga, sediakan pencarian ringkas berdampingan dengan RAB. Untuk mengelola banyak analisa, buka dokumen pustaka tersendiri. Bedakan memasukkan referensi dari mengubah sumber.

### 06:45 · Struktur model

![Open BIM Quantities 06:45 · Struktur model](gambar/1-405.jpg)

**Terlihat di layar** — Tab Quantities of the BIM model memperlihatkan Entities, Structure, Layers, Groups dan Search. Struktur memuat Project, IfcGrid dan IfcSite. Ada ikon mata dan target di sisi kanan.

**Usulan untuk estimator** — Bedakan pohon model dari pohon anggaran. Pengguna boleh menelusuri lantai atau kategori tanpa mengubah urutan bab RAB. Beri nama jelas ketika dua pohon dibuka bersama.

### 12:30 · Memilih bab mengubah isi detail

![Open BIM Quantities 12:30 · Memilih bab mengubah isi detail](gambar/1-750.jpg)

**Terlihat di layar** — Panel Data di bawah tabel menampilkan Code I dan Summary PEKERJAAN PERSIAPAN. Di sebelahnya tersedia Graphs. Tab Breakdown, Waste dan Certificates tetap terlihat.

**Usulan untuk estimator** — Untuk bab, tampilkan kode, nama, subtotal dan jumlah turunan. Saat item dipilih, ganti isi panel sesuai konteks sambil mempertahankan posisi panel.

### 13:00 · Satu lokasi untuk rincian yang berbeda

![Open BIM Quantities 13:00 · Satu lokasi untuk rincian yang berbeda](gambar/1-780.jpg)

**Terlihat di layar** — Data kini menampilkan Concept code A.1.1, Factor 1,00 dan Performance 100,00. Tooltip grafik memperlihatkan material Kayu Dolken dan angka 5.000,00.

**Usulan untuk estimator** — Perlihatkan arti faktor dan satuannya. Grafik harus menyediakan angka dan jalan ke baris sumber. Perbandingan dengan cuplikan sebelumnya menunjukkan manfaat ruang detail yang tetap.

### 15:30 · Perbandingan visual

![Open BIM Quantities 15:30 · Perbandingan visual](gambar/1-930.jpg)

**Terlihat di layar** — Pohon biaya bertambah, grafik batang berwarna muncul di bawah dan model tetap berada di sisi kanan. Banyak ruang tabel masih tersedia untuk menambah pekerjaan.

**Usulan untuk estimator** — Jadikan grafik panel opsional. Saat membandingkan bab, grafik boleh tetap terbuka. Saat memasukkan banyak baris, pengguna dapat menutupnya untuk menambah tinggi tabel.

### 18:00 · Membaca struktur di balik fasad

![Open BIM Quantities 18:00 · Membaca struktur di balik fasad](gambar/1-1080.jpg)

**Terlihat di layar** — Bangunan terlihat dalam tampilan garis dengan elemen berwarna di dalam model. Tabel biaya, data dan grafik masih berada pada susunan utama.

**Usulan untuk estimator** — Tawarkan mode transparan untuk menemukan elemen tertutup. Selalu sediakan pemulihan tampilan dan legenda. Warna perlu dilengkapi nama serta jumlah elemen.

### 23:20 · Anatomi aturan pengukuran

![Open BIM Quantities 23:20 · Anatomi aturan pengukuran](gambar/1-1400.jpg)

**Terlihat di layar** — Sets of measurement rules berisi struktur bab, daftar aturan, kondisi Selection dan tujuan pengukuran. Contoh kolom memakai nama Kolom 60x60 LT.1 serta nilai Volume (Net). Ada dialog kecil Edit untuk kode dan referensi.

**Usulan untuk estimator** — Uraikan aturan menjadi elemen yang cocok, besaran yang diambil dan baris tujuan. Tampilkan contoh hasil sebelum menerapkan. Simpan identitas elemen meski nama dipakai untuk mencari.

### 25:30 · Kerumitan memilih properti

![Open BIM Quantities 25:30 · Kerumitan memilih properti](gambar/1-1530.jpg)

**Terlihat di layar** — Editor kondisi memperlihatkan operator And, entitas Component, tipe Property, kondisi equals dan daftar parameter dengan nama grup. Banyak nama serupa muncul berurutan.

**Usulan untuk estimator** — Tampilkan properti yang benar-benar tersedia pada pilihan saat ini, lengkap dengan contoh nilai dan satuan. Sediakan pencarian dan mode lanjutan agar estimator tidak harus menghafal properti teknis.

### 29:15 · Menghubungkan balok dengan biaya

![Open BIM Quantities 29:15 · Menghubungkan balok dengan biaya](gambar/1-1755.jpg)

**Terlihat di layar** — Struktur IV.2 memuat subbagian. Kondisi berbasis nama Balok 30x50 Lt.1 muncul di tengah dan katalog biaya terbuka di kanan. Daftar aturan membedakan beton dan bekisting.

**Usulan untuk estimator** — Boleh memakai satu elemen untuk beton dalam m³ dan bekisting dalam m². Periksa duplikasi berdasarkan elemen, jenis pengukuran, lingkup dan tujuan. Jangan melarang semua pemakaian ulang.

### 31:45 · Meninjau cakupan model

![Open BIM Quantities 31:45 · Meninjau cakupan model](gambar/1-1905.jpg)

**Terlihat di layar** — Pohon elemen di kiri, tampilan 3D berwarna di kanan atas dan tabel di kanan bawah dapat dibandingkan sekaligus.

**Usulan untuk estimator** — Sediakan daftar elemen yang termasuk dan yang dikecualikan. Cantumkan jumlah serta alasan. Pisahkan status terlihat di layar dari status ikut dihitung.

### 33:00 · Pemeriksaan menurut lantai

![Open BIM Quantities 33:00 · Pemeriksaan menurut lantai](gambar/1-1980.jpg)

**Terlihat di layar** — Pohon menampilkan IfcBuildingStorey, Lantai 2 sampai Lantai Dak, Pondasi dan kategori IfcBeam. Beberapa komponen pada model berwarna kontras.

**Usulan untuk estimator** — Gunakan filter lantai untuk memeriksa kelompok kecil. Saat filter aktif, bedakan subtotal hasil filter dan total proyek. Menghilangkan filter harus memulihkan konteks sebelumnya.

### 33:30 · Memperbarui kuantitas

![Open BIM Quantities 33:30 · Memperbarui kuantitas](gambar/1-2010.jpg)

**Terlihat di layar** — Update the quantities memberi pilihan menghapus data anggaran saat ini atau memperbaruinya. Opsi pembaruan terpilih. Ada aturan pengukuran, basis biaya, pilihan impor dan anggaran dari proyek BIM.

**Usulan untuk estimator** — Pisahkan tindakan berisiko. Usulan sebelum terapkan adalah daftar baru, berubah, hilang, konflik dan input manual terdampak. Terapkan hanya setelah sumber serta identitas proyek cocok.

### 36:45 · Menemukan komponen terpilih

![Open BIM Quantities 36:45 · Menemukan komponen terpilih](gambar/1-2205.jpg)

**Terlihat di layar** — Pada model garis, beberapa kolom terlihat oranye. Di kiri terlihat cabang RAB terbuka, data di bawah dan grafik di sampingnya.

**Usulan untuk estimator** — Pilihan dari tabel seharusnya dapat ditelusuri ke daftar ID lalu model. Jika satu elemen berhubungan dengan beberapa pekerjaan, tampilkan semua kandidat dan biarkan pengguna memilih.

### 40:00 · Acuan utama untuk tata letak R17

![Open BIM Quantities 40:00 · Acuan utama untuk tata letak R17](gambar/1-2400.jpg)

**Terlihat di layar** — Pada gambar 1.280 × 720, batas tabel dan area model sekitar x 777. Di kiri atas ada pohon RAB. Data dan grafik berbagi bagian kiri bawah. Cabang IV.2.1 dan IV.2.2 memuat pekerjaan balok. Kode D.2.9 terlihat pada lebih dari satu cabang.

**Usulan untuk estimator** — Mulai mode BIM dengan pembagian 61% dan 39% termasuk kontrol model. Gunakan identitas baris unik untuk setiap kemunculan AHSP. Pilihan, volume dan histori masing-masing harus independen.

### 40:30 · Menyiapkan laporan

![Open BIM Quantities 40:30 · Menyiapkan laporan](gambar/1-2430.jpg)

**Terlihat di layar** — Dialog laporan memuat beberapa pilihan keluaran dan isian identitas. Struktur RAB masih terlihat di latar.

**Usulan untuk estimator** — Pratinjau sebaiknya berupa tab dokumen. Gunakan dialog singkat untuk parameter cetak atau lokasi berkas. Setelah menutupnya, kembalikan pengguna ke sel asal.

### 41:45 · Laporan kuantitas dan biaya

![Open BIM Quantities 41:45 · Laporan kuantitas dan biaya](gambar/1-2505.jpg)

**Terlihat di layar** — Perencanaan Gedung Hotel Sederhana di Makassar menampilkan bab persiapan dengan kode, satuan, deskripsi, kuantitas, harga dan jumlah.

**Usulan untuk estimator** — Urutan laporan mengikuti pohon proyek. Bedakan kode tampilan dari kode analisa. Cocokkan total laporan dengan cakupan ekspor, termasuk filter yang sengaja dipakai.

### 44:15 · Rincian pembentuk harga

![Open BIM Quantities 44:15 · Rincian pembentuk harga](gambar/1-2655.jpg)

**Terlihat di layar** — Laporan yang lebih terperinci memperlihatkan bagian pekerjaan dan baris komponen di bawahnya. Pembaca dapat melihat susunan di balik angka ringkasan.

**Usulan untuk estimator** — Hubungkan laporan ringkas dan analitis melalui identitas pekerjaan. Hindari menjumlahkan baris induk sekaligus seluruh komponen ketika membuat rekap.

## C · Plexos Project

Rekaman vidssave.com BIM 4D SCHEDULE & 5D COST (PLEXOS PROJECT) 1080P.mp4 · 20:32

### 01:03 · Model bangunan sebagai sumber

![Plexos Project 01:03 · Model bangunan sebagai sumber](gambar/2-63.jpg)

**Terlihat di layar** — Aplikasi pemodelan memperlihatkan struktur bertingkat, sejumlah komponen berwarna dan pohon di kanan. Cuplikan ini mendahului tampilan Plexos.

**Usulan untuk estimator** — Jangan menganggap perpindahan aplikasi sebagai bukti koneksi langsung. Di R17 tampilkan nama model, waktu sumber dan status koneksi. Tanpa sumber cocok, pertahankan RAB manual dan kosongkan geometri.

### 01:54 · Daftar pekerjaan dan Gantt

![Plexos Project 01:54 · Daftar pekerjaan dan Gantt](gambar/2-114.jpg)

**Terlihat di layar** — Proyek Pembangunan Hotel Papua memuat kelompok Ground Floor, pancang, pile cap dan kolom. Bar aktivitas sejajar dengan nama pekerjaan. Panel BIM dan model terlihat di bawah.

**Usulan untuk estimator** — Bekukan nama dan kode saat garis waktu digulir. Sinkronkan tinggi dan posisi vertikal baris kiri dan kanan. Sejajarkan sorotan aktivitas dengan sorotan batang.

### 02:45 · Waktu dan lokasi

![Plexos Project 02:45 · Waktu dan lokasi](gambar/2-165.jpg)

**Terlihat di layar** — Tampilan garis memuat sumbu waktu, lantai dan dak atas. Daftar pekerjaan dan model tetap tersedia. Ada pilihan Gantt Chart, Flow Lines, Graph Chart, WBS dan Calendars.

**Usulan untuk estimator** — Untuk pekerjaan berulang, satu tampilan dapat membandingkan urutan antar-lantai. Perlakukan sebagai eksplorasi lanjutan. Tab dalam video tidak membuktikan semua fungsi itu tersedia di R17.

### 04:27 · Kalender dan lingkup pilihan

![Plexos Project 04:27 · Kalender dan lingkup pilihan](gambar/2-267.jpg)

**Terlihat di layar** — Project Dates memperlihatkan Start Date 23/09/2022, Deadline, Selected Activity HTL serta area kalender. Daftar di sisi kiri tetap terlihat.

**Usulan untuk estimator** — Bedakan tanggal proyek, kalender kerja dan durasi aktivitas. Perlihatkan lingkup perubahan sebelum pengguna menerapkannya. Mengubah panel kalender saja tidak boleh menggeser jadwal.

### 06:09 · Memeriksa elemen di bawah pelat

![Plexos Project 06:09 · Memeriksa elemen di bawah pelat](gambar/2-369.jpg)

**Terlihat di layar** — Model diperbesar di bagian bawah. Elemen berwarna tampak di antara komponen abu-abu. Daftar elemen dan area garis waktu tetap tersedia.

**Usulan untuk estimator** — Izinkan zoom lokal pada model tanpa mengubah skala waktu atau scroll tabel. Posisi kamera menjadi bagian dari keadaan tampilan yang dapat dipulihkan.

### 07:00 · Isolasi kelompok

![Plexos Project 07:00 · Isolasi kelompok](gambar/2-420.jpg)

**Terlihat di layar** — Sejumlah bentuk terpisah tampak kuning di bidang 3D. Gantt dan daftar elemen terlihat bersamaan sehingga cakupan visual dapat diperiksa.

**Usulan untuk estimator** — Tampilkan status isolasi secara eksplisit. Sediakan tombol Tampilkan semua di dekat viewer. Menyembunyikan objek di layar tidak berarti mengeluarkannya dari perhitungan.

### 10:00 · Biaya, aktivitas dan daftar objek

![Plexos Project 10:00 · Biaya, aktivitas dan daftar objek](gambar/2-600.jpg)

**Terlihat di layar** — Pek. Pancang Diameter 40 menunjukkan Total Qty 401,54, progres 0,00 dan sisa 401,54. BIM Manager memuat 272 item IFC, ID, nilai, satuan dan properti. Model memperlihatkan kelompok tiang kuning.

**Usulan untuk estimator** — Pertahankan angka sumber sebelum pembulatan. Sediakan jejak aktivitas ke daftar elemen dan kontribusi per ID. Jumlah objek 272 berbeda makna dari besaran 401,54.

### 10:24 · Seleksi berganti ke pile cap

![Plexos Project 10:24 · Seleksi berganti ke pile cap](gambar/2-624.jpg)

**Terlihat di layar** — Pondasi Pile Cap Type 1 menunjukkan 77,26 dengan Unit Cost 6.500.000 dan Total Cost 502.190.000. Objek tampak pendek dan tersebar. Tabel biaya masih berada pada posisi yang sama.

**Usulan untuk estimator** — Contoh rekonsiliasi tepat adalah 77,26 × 6.500.000 = 502.190.000. Saat pilihan berubah, judul panel, daftar ID dan sorotan harus beralih bersama. Jangan biarkan hasil lama menimpa pilihan baru.

### 12:57 · Kembali ke urutan pelaksanaan

![Plexos Project 12:57 · Kembali ke urutan pelaksanaan](gambar/2-777.jpg)

**Terlihat di layar** — Gantt menampilkan aktivitas pancang, beberapa jenis pile cap dan garis penghubung. Tanggal tertera di atas. Model tiang masih terlihat pada bagian bawah.

**Usulan untuk estimator** — Pertahankan identitas aktivitas ketika beralih dari biaya ke jadwal. Jika satu pekerjaan dibagi beberapa zona waktu, tampilkan alokasi per zona agar biaya tidak terulang penuh.

### 14:39 · Pengaturan rekaman

![Plexos Project 14:39 · Pengaturan rekaman](gambar/2-879.jpg)

**Terlihat di layar** — Di atas viewer terlihat pilihan codec, frame rate 30, periods per second 2,0, ukuran render dan kualitas. Gantt tetap terlihat di belakang.

**Usulan untuk estimator** — Ekspor rekaman adalah tindakan sesekali yang sesuai untuk dialog. Bedakan kecepatan pemutaran dan rentang tanggal. Tidak perlu membangun ekspor video pada putaran docking.

### 15:30 · Simulasi berdasarkan tanggal

![Plexos Project 15:30 · Simulasi berdasarkan tanggal](gambar/2-930.jpg)

**Terlihat di layar** — Daftar tanggal dan pekerjaan berdampingan dengan beberapa pandangan bangunan. Terlihat Jumat 14 April 2023 dan pekerjaan kolom 60x60. Ada legenda warna.

**Usulan untuk estimator** — Cantumkan tanggal simulasi dan sumber jadwal. Bedakan rencana, simulasi dan progres yang benar-benar dilaporkan. Model berwarna tidak cukup untuk mengesahkan pekerjaan terpasang.

### 16:21 · Beberapa sudut pandang

![Plexos Project 16:21 · Beberapa sudut pandang](gambar/2-981.jpg)

**Terlihat di layar** — Bagian bawah menampilkan gambar bangunan dari beberapa sudut dalam bidang berbeda. Daftar aktivitas dan Gantt masih berada di atas.

**Usulan untuk estimator** — Jika diperlukan, satu pilihan aktivitas dapat dipakai oleh beberapa kamera. Sediakan satu viewer sebagai bawaan untuk menjaga ruang dan kinerja. Cuplikan ini tidak membuktikan panel dapat diseret bebas.

### 17:12 · Orientasi tampilan

![Plexos Project 17:12 · Orientasi tampilan](gambar/2-1032.jpg)

**Terlihat di layar** — Dialog berisi ikon kubus, sumbu dan parameter posisi. Pada model terlihat komponen berwarna dan potongan melalui bangunan.

**Usulan untuk estimator** — Pisahkan kontrol visual dari penyuntingan geometri. Sediakan orientasi standar dan tombol pemulihan. Jangan memperlakukan penampang tampilan sebagai batas volume.

### 18:54 · Membaca biaya dan nilai tagihan

![Plexos Project 18:54 · Membaca biaya dan nilai tagihan](gambar/2-1134.jpg)

**Terlihat di layar** — Ringkasan menunjukkan Cost 32.503.041.952,30 dan Billing 38.757.381.347,36. Di bawahnya ada Total Qty, % Executed, Pend Qty, Unit Cost, Total Cost, Billing Price dan Total Billing.

**Usulan untuk estimator** — Selisih dua angka tampilan adalah 6.254.339.395,06. Jangan menamainya laba bersih atau uang diterima tanpa definisi kontrak dan transaksi. Tampilkan istilah serta dasar angka yang berbeda secara eksplisit.
