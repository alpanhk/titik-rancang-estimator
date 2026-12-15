# 01  Audit kondisi aktual dan register temuan

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Keputusan yang disarankan

Tunda persetujuan implementasi hingga alur kerja utama, kebijakan simpan dan makna angka disepakati. Pengguna kesulitan memasukkan pekerjaan karena sistem membagi perhatian antara tabel, rincian, grafik dan model kosong. Ada risiko yang lebih serius ketika subtotal langsung diberi nama total RAB atau ketika kebutuhan tanpa analisis tampil seolah bernilai nol.

Tiga keputusan paling mendesak ialah menggunakan tabel selebar ruang kerja untuk pekerjaan manual, menyatukan input pekerjaan dan membedakan draf, versi berkas serta baseline. Pengujian kenyamanan perlu mengukur apakah estimator dapat menyelesaikan tugas dan menjelaskan angkanya.

## Peta berkas

| Dokumen | Pertanyaan yang dijawab |
| --- | --- |
| [01-Audit](01-Audit.md) | Audit kondisi aktual dan register temuan |
| [02-PRD](02-PRD.md) | Kebutuhan produk dan batas lingkup |
| [03-Navigasi](03-Navigasi.md) | Arsitektur informasi dan peta navigasi |
| [04-Alur](04-Alur.md) | Perjalanan pengguna dan alur kerja |
| [05-Sistem-Desain](05-Sistem-Desain.md) | Sistem desain untuk aplikasi desktop |
| [06-Layar](06-Layar.md) | Spesifikasi layar dan dialog |
| [07-Interaksi](07-Interaksi.md) | Interaksi tabel, keyboard dan mouse |
| [08-Aturan-Bisnis](08-Aturan-Bisnis.md) | Aturan biaya, volume dan laporan |
| [09-BIM](09-BIM.md) | Integrasi BIM dan Revit |
| [10-Integritas](10-Integritas.md) | Integritas data, migrasi dan pemulihan |
| [11-Pengujian](11-Pengujian.md) | Rencana pengujian dan kriteria penerimaan |
| [12-Roadmap](12-Roadmap.md) | Urutan pengembangan dan keputusan persetujuan |

## Bukti visual utama

![R17 • satu pekerjaan dan panel model kosong](Bukti/A-RAB.png)

Nama pekerjaan tersisih oleh kolom dimensi dan persentase. Dalam dua baris perintah, aksi yang dibutuhkan sekali pada awal proyek berdampingan dengan aksi yang digunakan ratusan kali. Dokumen 03 memetakan tempat tujuan tiap perintah.

![R17 • rincian aktif sebelum angka diterapkan](Bukti/B-Rincian.png)

Saat menyunting rincian, pengguna melihat nilai lama di beberapa tempat dan nilai masukan di bagian bawah. Tampilkan nilai sebelum, perubahan yang belum diterapkan dan hasil sesudahnya hanya di tempat keputusan dibuat.

## Acuan dan batas pembuktian

Acuan lokal adalah Titik Rancang Studio 5.6.0 R17, desktop Windows. SHA256 GUI 85add21ba56c504ec6c21a97e5b24949a06f47efc65655bb38e85aa1a2111331 dan CLI 821c862d4761fe68262921d9ccd562326409797c939daa903e9d5247cc688de4 cocok dengan daftar rilis. Pemeriksaan sumber memakai outputs/OpenCode-Studio-560/R17/src. Hash biner tidak membuktikan reproduksi build dari setiap berkas. Folder Desain Ulang Estimator yang terhenti, R13F, simulasi HTML serta sumber utama lama tidak digabungkan ke hasil R17.

| Kode | Jenis bukti | Batas |
| --- | --- | --- |
| U | Pemeriksaan baru atas salinan, angka, SQLite atau XML | Tidak membuktikan tombol GUI berjalan |
| K | Kode, konfigurasi atau kontrak yang dibaca | Jalur tersedia tidak menjamin mudah ditemukan |
| V | Tampilan terekam di arsip QA | Bukti kondisi yang tampak pada gambar |
| H | Laporan uji atau observasi sebelumnya | Bukan pengulangan uji pada sesi ini |
| R | Risiko atau pertanyaan yang masih terbuka | Harus direproduksi sebelum disebut cacat pasti |

Peninjauan otomatis memblokir peluncuran salinan GUI dengan diagnostik lokal. Tidak ada sesi GUI baru melalui jalur tersebut. Tinjauan visual memakai arsip R17, termasuk ringkasan, lama, master, dialog, pemetaan, viewer dan ekspor. Tidak ada perubahan produk, proyek kerja, instalasi, kode atau RVT. Belum ada uji manusia baru, printer fisik, semua kategori Revit, pemulihan setelah listrik putus atau seluruh kombinasi resolusi.

## Cakupan yang dapat dihitung

| Objek | Hasil | Cara membaca |
| --- | --- | --- |
| Berkas | 124 berkas aplikasi terpilih, 103 untuk ekstraksi AST | TS, TSX, Rust, C#, XAML, CSS dan berkas pendukung sesuai manifest. Dependensi, hasil kompilasi dan folder tes terpisah dikecualikan. |
| Hubungan | 1.788 simpul dan 5.330 relasi mentah Graphify | 626 kelompok relasi lintas berkas tersaring. Hubungan dinamis antarmuka dan perintah diperiksa terpisah. |
| Kontrol | 601 deklarasi di 30 TSX, termasuk 351 button | Elemen dinamis bisa muncul berkali-kali. Definisi dan jumlah tombol terlihat berbeda. Dua hasil parser parsial dikonfirmasi dengan Rolldown tanpa kesalahan sintaks. |
| Visual | 182 gambar PNG di arsip Final-85add21b diinventarisasi. 19 disertakan | Sampel diperiksa secara visual. Inventaris bukan pemeriksaan manual setiap piksel. |
| Data | 7 TRE3, 1 sumber Excel 195 lembar dan 101 lembar dua hasil ekspor | Cek CLI dan hitung ulang desimal untuk tujuh proyek. Nama, rumus dan cache dibaca dari XML ekspor. |
| Lingkup | 8 halaman utama, 16 indeks alat, 13 halaman klasik dan konektor | Cakupan navigasi mengikuti kode. Uji penerimaan manual tetap diperlukan. |

## Hasil pemeriksaan ulang

| Kasus | Pekerjaan / ber-AHSP | Total CLI dalam Rp | Catatan |
| --- | --- | --- | --- |
| Galian | 1 / 1 | 32.572.131,375 | Biaya langsung 25.516.750 |
| H4 | 1 / 1 | 33.536.000,56875 | Volume 252,25 m³ |
| Dinding | 3 / 1 | 2.550.000 | Kontrol sebelum perubahan |
| Alur | 3 / 2 | 2.400.000 | Dua pemakaian satu kode |
| Gedung TPS | 109 / 1 | 2.057.349.148 | 108 harga langsung |
| NSMTS | 1 / 0 | 0 | 16,7064 m² tanpa harga yang lengkap |
| Lampung | 25.785 / 0 | 794.579.000.000 | 1 masalah, 11 peringatan |

Perhitungan ulang desimal dengan pembacaan tabel versions secara baca-saja berbeda kurang dari Rp0,01 per total. Pengujian ini mengikuti rumus produk, tidak mengesahkan sumber harga, volume lapangan, penafsiran pajak atau kelengkapan impor. SHA256 tujuh sumber dan salinan sama sebelum dan sesudah pemeriksaan. Hasil cek sumber Lampung secara terpisah sama dengan nilai tersimpan REKAP E17. Rinciannya di dokumen 08.

## Register temuan dan risiko

P1 berarti wajib diputuskan sebelum alur terkait dapat diterima. P2 berarti perlu validasi atau penyempurnaan sebelum penerimaan modul. Prioritas ini menilai kebutuhan produk sehingga dapat berbeda dari tingkat bug teknis dalam laporan lama. Empat puluh dua P1 dan lima belas P2 mencakup risiko serta kontrol yang harus dijaga. Setiap Axx berpasangan dengan Txx pada dokumen 11.

### Mulai dan identitas

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A01 · P1 · V K | **Awal / main.tsx 51–57, load di main.rs 24**. Tanpa jalur terakhir, mesin memuat contoh. Header bisa hanya berbunyi Belum disimpan. Pengguna dapat mengira data contoh sebagai proyeknya. | Tawarkan Baru, Buka dan Contoh secara eksplisit. Saat sesi Revit sah, pertahankan jalur masuk model. |
| A02 · P1 · V K | **Proyek / N4, main.tsx 72–115**. Ruang kerja, daftar, berkas terakhir dan data identitas tersebar. Nama berkas generik tidak membedakan dua proyek. | Satu pemilih dengan nama, kode, revisi dan lokasi lengkap saat diminta. Pisahkan identitas dari daftar. |
| A03 · P1 · H K | **Baru / Master.tsx 54–67**. Jalur kosong melewati filter master. Syarat !current dan !current?.analyses dapat memunculkan dua pesan bertentangan. | Tampilkan sumber setelah dipilih. Bedakan memuat, kosong, filter nihil dan hanya harga. |
| A04 · P1 · K | **Baru / Master.tsx 67, main.rs 35**. Jalur Mulai kosong di Master memanggil blank tanpa nama. Kedua jalur di formulir menuju go(6). Nama bisa kembali ke bawaan. | Teruskan nama yang sudah diketik, beri ringkasan pilihan dan arahkan ke RAB. |
| A05 · P1 · V K | **Navigasi / N10, main.tsx 76–110, Pages.tsx 135**. BoQ, RAB, Klasik dan Mode lama membuka pengalaman berbeda. Klasik meluncurkan proses lain. | Satu jalur utama, akses kompatibilitas bernama jelas, tampilkan berkas dan versi yang akan dibuka. |

### Ruang kerja dan konteks

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A06 · P1 · V K | **RAB / A-RAB, RabWorkspace.tsx 475–507 dan 620–632**. Ada 22 perintah pada dua baris utama di contoh. Urung, Ulangi dan Mode lama muncul lagi di bawah. | Batasi perintah tetap, pindahkan tindakan jarang ke menu dan tindakan pilihan ke konteks. |
| A07 · P1 · V K | **RAB / A-RAB, RabWorkspace.tsx 55, RabStorage.ts**. Panel model bawaan 39% meski tidak ada model. Banyak ruang berisi instruksi yang sama. | Buka viewer atas permintaan atau ketika menelusuri elemen. Ingat proporsi saat digunakan. |
| A08 · P1 · V K | **RAB / B-Rincian, RabDetail.tsx**. Grafik batang tunggal dan detail membagi sisa ruang. Penyuntingan rincian memerlukan gulir. | Detail sesuai permintaan. Grafik di analisis. Sel volume gabungan membuka asal nilainya. |
| A09 · P1 · V K | **Tabel / RabGrid.tsx 779–821, A-RAB**. Kolom A–D dan dua persentase tetap muncul meski kosong. Nama galian terpotong. | Tujuh kolom awal, dimensi bernama saat dibuka. Kolom opsional ikut pemetaan alamat keyboard. |
| A10 · P1 · K U | **Biaya / RabGrid.tsx 771, 813–819, main.rs 8–17**. Baris akar menyebut total RAB namun memakai total langsung. Galian memiliki dua nilai berbeda. | Namai subtotal langsung dan total akhir secara eksplisit. Sediakan jembatan hitung. |
| A11 · P1 · V H | **Filter / I4, RabGrid.tsx 767–778**. Hasil kosong masih dapat berdampingan dengan pilihan lama dan nilai proyek. Tindakan berisiko salah sasaran. | Pisahkan hasil filter dan total proyek. Bekukan aksi pada target tersembunyi, sediakan tampilkan baris. |
| A12 · P1 · K H | **Konteks / RabWorkspace.tsx 118–134, Pages.tsx**. Riwayat lokal dibersihkan saat komponen dimulai. Audit kehilangan seleksi setelah pindah. Urutan pemicu persis perlu diuji. | Simpan konteks per identitas proyek dan tampilan. Hapus riwayat bila dokumen benar-benar berubah. |
| A13 · P2 · K V | **Halaman / RabGrid.tsx 36, 299, 377, P1-hal1**. Halaman 100 baris mencakup struktur. Nomor posisi tampilan bisa disangka nomor pekerjaan. | Tampilkan jumlah pekerjaan, rentang baris dan jalur bab. Cari lintas halaman dengan identitas. |

### Input dan penyimpanan

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A14 · P1 · K V | **Bab / I1a, RabWorkspace.tsx 419–435, RabEdit.ts 320**. Tambah subbab bisa membuka Tambah bab. Bab baru hanya muncul dari pekerjaan pertama. | Pisahkan bab akar dan subbab. Usulkan penyimpanan node kosong yang kompatibel, tanpa item dummy. |
| A15 · P1 · K V | **Pekerjaan / I1b, RabWorkspace.tsx 437–453**. Formulir membuat volume 1, harga kosong menjadi nol, AHSP dipilih kemudian. Kuantitas bisa terlupakan. | Satu editor berisi tujuan, satuan, volume kosong, sumber harga dan pratinjau. |
| A16 · P1 · K | **Pintasan / RabGrid.tsx 445–531, RabWorkspace.tsx 437**. Ctrl+Enter membuat templat sendiri. Menu dan keyboard dapat menghasilkan isian berbeda. | Semua pemicu membuka perintah yang sama setelah validasi sel aktif. |
| A17 · P1 · K R | **Transaksi / RabWorkspace.tsx 246–267, 447–453**. inputTransact mengembalikan hasil sinkron sebelum antrean simpan selesai. Form dapat ditutup terlalu dini. | Pertahankan isian sampai hasil akhir. Bedakan ditolak, batal, gagal dan tersimpan. |
| A18 · P1 · H K | **Simpan / Uji-Hybrid H2, main.tsx 51, RabWorkspace.tsx 213–225**. Dibatalkan menjadi false lalu dianggap gagal. Pesan dapat tertinggal sesudah simpan sukses. | Hasil terpisah untuk batal, gagal dan sukses. Hapus pesan basi hanya sesudah hasil terverifikasi. |
| A19 · P1 · H U | **Revisi / H4, engine.rs 387–404 dan 455–508**. Enter lalu Simpan dapat menambah dua versi. Nomor JSON bisa tertinggal satu karena serialisasi mendahului insert. | Gunakan ID versi SQLite saat membaca. Pisahkan draf, simpan berkas, terbitkan dan baseline. |
| A20 · P1 · K R | **Simpan / main.tsx 39–43, shellExport.ts**. Simpan di shell dan simpan editor mempunyai lingkup berbeda. Penjagaan editor sudah ada dan perlu dipertahankan. | Satu status dengan nama target. Selesaikan isian aktif dahulu dan arahkan kembali ke sel bila tidak valid. |

### Harga dan pustaka

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A21 · P2 · K H | **AHSP / Pages.tsx, shellExport.ts 40–48, main.rs 48–50**. links.size dan jumlah baris dengan analisis valid sama-sama disebut AHSP terpakai. | Tampilkan kode unik, pekerjaan terkait dan kode putus secara terpisah. |
| A22 · P1 · V H | **Harga / I2, RabInput.tsx 385–519**. Penggantian analisis belum memberi perbandingan nilai lama dan baru pada total. Istilah data internal muncul. | Tampilkan satuan, komponen, nilai lama, baru, selisih item dan total dari mesin yang sama. |
| A23 · P1 · K R | **Biaya / lib.rs 84–149, CostMethod.tsx**. Tarif proyek aktif menonaktifkan tarif analisis. Angka pustaka dan proyek dapat berbeda tanpa kesalahan. | Nyatakan lokasi pembebanan, persentase efektif, pembagi dan alasan perubahan. |
| A24 · P1 · K R | **Pustaka / lib.rs 53–110, engine.rs 152–270**. Indeks mempertahankan kode pertama dan komponen hilang dapat bernilai nol. Validasi terpisah mendeteksinya. | Tampilkan harga bermasalah di pemilih dan rincian. Blokir penerbitan final hingga diperbaiki. |
| A25 · P1 · K R | **Harga wilayah / catalog.rs 210–333, prices.rs**. Pustaka campuran memungkinkan hanya sebagian harga cocok. Ada pemeriksaan revisi saat menerapkan. | Pisahkan cocok, tak berubah, hilang, terkunci dan beda satuan. Jangan timpa harga survei tanpa pilihan. |
| A26 · P2 · K R | **Master / Library.tsx, catalog.rs 83–209, 349–390**. Impor, pengarsipan dan pembaruan berpotensi disamakan dengan perubahan proyek aktif. | Bedakan identitas pustaka, asal, periode, hak penggunaan dan salinan proyek. |

### Keandalan impor dan keluaran

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A27 · P1 · U K | **Impor / import.rs 23–56, lampung.rs**. Lampung menghasilkan total tepat tetapi enam paket pada peringatan tetap agregat. Dua gagal ekspansi detail. | Pratinjau per lembar, tunjukkan baris LS, sumber, selisih dan alasan. Cegah induk dan detail terjumlah dua kali. |
| A28 · P1 · U | **Impor / Lampung-sumber.txt**. Peringatan memuat 2.505 sel galat, 902 referensi eksternal/rusak dan tujuh baris perlu verifikasi menurut importir. | Pisahkan kelengkapan sumber dari kecocokan nominal. Buka daftar alamat dan catatan penanganan. |
| A29 · P1 · U K | **Kebutuhan / control.rs 114–138**. Harga langsung dilewati pada agregasi komponen. Lampung tidak memiliki analisis tertaut. | Ungkap cakupan berdasarkan jumlah serta nilai. Bedakan tidak terurai dari kebutuhan nol. |
| A30 · P1 · U K | **Ekspor / Sel-Formula.csv, export/plan.rs 510–623**. Tenaga F7 dan F8 memiliki formula dengan nilai tersimpan nol. Excel menghitung angka positif. | Isikan hasil formula yang valid atau beri batas dukungan yang jelas dan hentikan penerbitan bila hasil tidak konsisten. |
| A31 · P1 · K R | **Ekspor / shellExport.ts, main.rs 53–83, files.rs 180–195**. Studio memakai gerbang ekspor. Perintah klasik memanggil fungsi laporan langsung. Kesetaraan cap draf lintas format belum terbukti. | Satu kebijakan terbit untuk GUI, CLI, cetak dan klasik. Bedakan data kerja dari dokumen final. |
| A32 · P2 · K V | **Dokumen / A1, main.rs 79, book.rs**. Nama Estimasi generik, ekspor cepat dan pusat dokumen berbeda. Lembar cetak bergantung prasyarat. | Pakai kode, revisi, jenis dan status pada nama. Tampilkan lembar tidak tersedia dengan alasannya. |
| A33 · P1 · K R | **Pajak / lib.rs 156–214**. Pengecualian ditentukan token persis [NONPPN] di sumber. Penyuntingan teks dapat memengaruhi nilai akhir. | Jadikan atribut yang terlihat dan kompatibel dengan data lama. Pratinjau dasar pajak sebelum menyimpan. |

### Volume, pembesian dan model

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A34 · P1 · K H | **Volume / N3, N7-edit, Volume.tsx**. Input manual lengkap berada di wilayah BIM sementara editor RAB lebih terbatas. | Akses formulir yang sama dari tabel. Tawarkan metode volume sesuai satuan saja. |
| A35 · P1 · K R | **Volume / lib.rs 48–52, measure.rs 51–83**. Koreksi mengganti jumlah sumber. Tanpa koreksi, manual dan bacaan dijumlah. Metode dapat tumpang tindih. | Tampilkan persamaan, asal, pilihan nilai dan alasan koreksi. Minta tinjau lokasi ganda. |
| A36 · P1 · K R | **BBS / steel.rs, engine.rs 207–214**. Massa bergantung panjang, jumlah dan kg/m. Perubahan sumber bisa membuat volume berbeda dari massa. | Tampilkan spesifikasi, satuan, panjang, massa, pembulatan pesanan dan status lama terpisah. |
| A37 · P1 · K V | **BIM / B1, RevitSchedule.tsx, QuickTakeoff.tsx**. Pilihan inspeksi model dan centang pemindahan ke RAB berbeda. Salah menafsirkan dapat memasukkan kelompok yang salah. | Tampilkan jumlah elemen yang diperiksa dan yang ditransfer secara terpisah beserta subtotal. |
| A38 · P1 · K R | **BIM / revit/README.md, ModelScan.cs**. Tautan langsung, fase, opsi dan pengecualian kategori membatasi cakupan. | Tampilkan lingkup, filter, kategori dilewati, tautan tidak termuat dan waktu baca. |
| A39 · P1 · K R | **BIM / engine.rs 216–265, overlap.rs**. Kontrol unit dan konflik sudah ada di mesin. Penolakan sebelum memilih di tiap jalur belum terbukti. | Saring unit sejak pemilihan, bedakan konflik satu item dari pemakaian sah lintas pekerjaan. |
| A40 · P1 · K H | **BIM / RabSync.ts, Session.cs, Verifikasi-Aktivasi**. Pasangan model dan penanda sesi melindungi viewer. Bukti mesin tidak menggantikan uji langsung. | Pertahankan penolakan sesi lama. Beri penjelasan dan jalan pemuatan ulang. |
| A41 · P1 · K R | **Revit / Setup5D.cs, App.cs, README**. Ada tindakan terpisah untuk menambah parameter dan mengisi data model. Dampaknya berbeda dari membaca kuantitas. | Pisahkan tindakan tulis, pratinjau objek dan bidang, persetujuan, hasil transaksi dan status berkas. |
| A42 · P2 · K R | **Privasi / revit/README.md, Exchange.cs**. Data sesi memuat judul, jalur dan kuantitas serta dapat tertinggal sesudah tutup. | Tunjukkan lokasi, umur dan ukuran. Pembersihan hanya setelah kedua aplikasi tutup dan ada pilihan pengguna. |

### Pelaksanaan

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A43 · P1 · K R | **Jadwal / Schedule.tsx, engine.rs 277–309**. Baseline memerlukan pemeriksa, volume mingguan dan pemeriksaan bersih. Revisi kerja bisa berbeda. | Ringkas penghalang dengan tautan. Tampilkan acuan dan rencana berjalan berdampingan. |
| A44 · P1 · K R | **Opname / engine.rs 309–353**. Pencatatan tambahan dapat disalahpahami sebagai kumulatif. Entri ganda dibatasi per minggu dan pekerjaan. | Tampilkan sebelumnya, tambahan, sisa, bukti dan pemeriksa. Koreksi tercatat terpisah. |
| A45 · P2 · K R | **Pengadaan / control.rs 68–138**. Kebutuhan teknis, stok, sudah pesan dan kemasan menggunakan besaran berbeda. | Tampilkan rumus kekurangan dan minggu perlu. Jadwal belum lengkap tidak menghasilkan tanggal pasti. |
| A46 · P2 · K R | **Analisis / Tools.tsx alat 7 dan 12, export/plan.rs**. OH, jumlah orang dan durasi bukan ukuran yang sama. Rekomendasi otomatis setara demo belum terbukti. | Bedakan analisis teoretis, skenario regu dan biaya aktual. Jangan ubah baseline otomatis. |
| A47 · P2 · K R | **Kontrol / export/plan.rs, control.rs**. Keberadaan lembar RAP, Arus Kas, Termin dan Kontrol 5D tidak membuktikan data lengkap. | Bedakan anggaran, rencana pelaksanaan, penerimaan dan pengeluaran aktual. Cantumkan periode dan sumber. |

### Interaksi dan pengendalian mutu

| ID / bukti | Masalah, dampak dan sumber | Perbaikan yang diusulkan |
| --- | --- | --- |
| A48 · P2 · K V | **Akses / Sheet.tsx, RabGrid.tsx 439–467**. F2 dapat bermakna edit sel atau pilih AHSP. Tata gerak berbeda antargrid. | Tetapkan prioritas event, fokus terlihat dan bantuan per konteks. Pertahankan akses AHSP lewat pintasan pengganti. |
| A49 · P2 · K V | **Tempel / RabInput.tsx 225–351, I3**. Pratinjau sudah ada. Header, desimal dan data parsial tetap perlu kontrak eksplisit. | Tampilkan pemetaan kolom, baris salah, jumlah calon dan tujuan. Dilarang menghilangkan baris tanpa pemberitahuan. |
| A50 · P2 · V R | **Jendela / N0, r11Shell.css**. Beberapa area gulir dapat memisahkan fokus dari perintah. Bukti resolusi belum memastikan semua skala Windows. | Satu gulir tabel dominan, kepala kolom dan total tetap terjangkau. Modal mempunyai batas tinggi. |
| A51 · P2 · K R | **Navigasi / main.tsx, main.rs 85–93**. Klasik membuka executable terpisah pada berkas tersimpan. Draf aktif dan versi lain bisa tertukar. | Tampilkan sumber dan kunci identitas, cegah penyimpanan konflik, beri opsi buka salinan. |
| A52 · P1 · K R | **Pemulihan / engine.rs 398–509**. Histori antarmuka dibatasi 100 versi. Cadangan harian berbeda dari pemulihan edit yang belum tersimpan. | Bedakan cakupan riwayat dan draf. Tawarkan pulihkan sebagai salinan, tunjukkan waktu dan versi. |
| A53 · P2 · H R | **Rilis / R17-Rilis, R17-Migrasi-Rollback**. Beberapa instalasi dapat hidup berdampingan. Paket dan konektor dapat berbeda versi. | Identifikasi kanal, versi, profil dan kecocokan konektor dalam informasi aplikasi. |
| A54 · P2 · U R | **Kinerja / Uji-CLI, QA Stress**. Durasi hitung CLI tidak mengukur respons editor, gulir atau penggunaan memori. | Ukur terpisah waktu buka, fokus, pencarian, hitung, simpan, ekspor serta pemakaian memori. |
| A55 · P2 · V H | **Bantuan / N9, I1a**. Penjelasan panjang dan istilah teknis mengisi ruang sementara langkah yang diinginkan kurang jelas. | Berikan pesan singkat dekat bidang, tindakan pemulihan dan rincian teknis yang dapat dibuka. |
| A56 · P1 · H R | **Tata kelola / Kontrak13, Ringkasan QA**. Lulus regresi lama melindungi tata letak 61/39 yang kini dipersoalkan. Belum ada pembuktian kenyamanan oleh pengguna baru. | Pisahkan persetujuan desain, bukti ketepatan data, uji manusia dan izin implementasi. |

### Hasil pemeriksaan tambahan

**A57 · P1 · U K.** Excel menampilkan Rp32.572.131,38 dan PDF Rp32.572.131,37 pada total yang secara desimal tepat Rp32.572.131,375. Tentukan satu aturan presisi final lintas format dan hindari pembulatan ganda. Audit nilai mentah serta hasil yang dibaca manusia. Lihat dokumen 08, [nilai dan tampilan Excel](Lampiran/Excel-baca-saja.csv), [uji cetak PDF](Lampiran/Cek-PDF.csv) dan [sampul yang dirender](Bukti/Galian-cover.png). Nomor ini ditambahkan sesudah rekonsiliasi awal. Temuan menguji tampilan dua desimal, berbeda dari toleransi pemeriksaan mesin.

## Cara menelusuri bukti

Semua jalur dimulai dari E:/TITIK RANCANG/outputs. Gunakan OpenCode-Studio-560/R17 untuk R17. TSX dan TS berada di src/studio, main.rs Tauri di src/studio/src-tauri/src, Rust perhitungan di src/src, konektor di src/revit. main.rs klasik berada di src/src. Gambar nama pendek dicocokkan melalui Rujukan-gambar.csv. Nomor baris mengikuti sumber asli.

- [Uji hitung, simpan dan navigasi R17](../OpenCode-Studio-560/R17/Uji-Hybrid-Codex.md) dan [audit penggunaan lama](../OpenCode-Studio-560/R17/Uji-Manual-Codex/Estimator-1512a/Audit-UX-R17.md).
- [Ringkasan regresi](../OpenCode-Studio-560/R14-R17/QA/Bukti/Final-85add21b/Ringkasan.md), [kontrak tampilan](../OpenCode-Studio-560/R17/Kontrak13.md), [rilis](../OpenCode-Studio-560/R17/R17-Rilis.md) dan [migrasi](../OpenCode-Studio-560/R17/R17-Migrasi-Rollback.md).
- [Konektor](../OpenCode-Studio-560/R17/src/revit/README.md) dan [penilaian simulasi terpisah](../Simulasi%20Alur%20Estimator/Evaluasi-Usabilitas-Independen.md). Dua risiko simulasi mengenai satuan dan proyek kosong tidak digeneralisasi ke R17. Mesin R17 mempunyai pemeriksaan keduanya.
- [Berkas](Lampiran/Berkas.csv), [relasi](Lampiran/Relasi.csv), [kontrol](Lampiran/Kontrol-UI.csv), [gambar](Lampiran/Rujukan-gambar.csv), [CLI](Lampiran/Uji-CLI.csv), [perhitungan](Lampiran/Rekonsiliasi.csv), [hasil impor](Lampiran/Lampung-sumber.txt), [lembar](Lampiran/Buku-Excel.csv) dan [formula](Lampiran/Sel-Formula.csv).

---

[Daftar dokumen](01-Audit.md) · [Berikutnya](02-PRD.md)

