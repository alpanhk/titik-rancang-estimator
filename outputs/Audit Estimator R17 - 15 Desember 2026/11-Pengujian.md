# 11  Rencana pengujian dan kriteria penerimaan

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Empat status bukti

1. **Diperiksa ulang.** SHA256 dua program, tujuh salinan TRE3 melalui --check, satu salinan Excel Lampung, perhitungan desimal atas data tujuh proyek, struktur dua ekspor, kalkulasi penuh Excel baca-saja dan delapan permintaan PDF melalui CLI, inventaris kode serta sampel gambar. Lihat dokumen 01 dan 08.
2. **Historis.** Regresi R17, laporan H1–H4, audit tampilan dan pengujian installer terdahulu. Pertahankan syarat keselamatan dan keutuhan lama. Ubah syarat visual hanya setelah keputusan desain.
3. **Belum diuji ulang.** Klik GUI baru, Revit hidup, printer, pintasan desktop, pembaca layar, migrasi dan pemulihan paksa. Peninjauan otomatis menolak perintah peluncuran GUI dengan diagnostik. Tidak ada penggantian instalasi atau pengujian merusak.
4. **Uji sasaran.** Semua T01–T57 adalah usulan pengujian penerimaan perbaikan mendatang. Tidak satu pun diberikan status lulus untuk produk baru. Satu uji bisa memerlukan beberapa kombinasi.

## Prosedur pengujian yang dapat diulang

Sebelum pengujian, catat versi program dan konektor, hash data, OS, CPU, RAM, GPU, resolusi fisik dan logis, skala, versi Excel, status internet, profil, waktu dan identitas penguji. Gunakan data salinan. Catat perubahan dari keadaan awal sampai tutup dan buka ulang. Pada skenario gagal periksa apakah berkas tetap utuh. Bukti minimal berupa gambar sebelum dan sesudah, log waktu, ID tersamarkan, hasil numerik dan alasan putusan.

Untuk reproduksi pemeriksaan audit, ambil versi terbaru tiap salinan dengan urutan ID SQLite, baca isi secara baca-saja, hitung kuantitas dan biaya dengan aritmetika desimal independen mengikuti dokumen 08. Bandingkan dengan keluaran perintah pemeriksaan R17 pada target laporan baru. Tidak ada bacaan dengan pilihan dimensi 2 pada data uji ulang ini. Karena itu, uji khusus dimensi tetap diperlukan. Periksa SHA sebelum dan sesudah. Untuk buku Excel, baca definisi worksheet dan XML sel tanpa menjalankan formula eksternal.

## Matriks penerimaan

Setiap Txx merujuk Axx. Rxx merujuk kebutuhan di dokumen 02. Lxx merujuk unit tugas di dokumen 06. Kolom status, hasil aktual, bukti dan penanggung jawab tersedia pada Lampiran/Matriks.csv.

### Orientasi dan tabel

| Uji dan lingkup | Skenario pada data uji | Kriteria penerimaan |
| --- | --- | --- |
| T01 · R01 · L01,L04 | Profil baru dan mode tanpa sesi. Buka, batal, buka contoh. | Profil bersih tidak menampilkan nilai contoh hingga dipilih. Berkas rusak tidak beralih ke demo. |
| T02 · R01 · L01,L03 | Dua salinan dengan nama sama. Ganti melalui Terakhir. | Dua Proyek.tre3 di folder berbeda dapat dikenali sebelum dibuka. |
| T03 · R01 · L02,L24 | Katalog kosong, harga saja, filter nihil. Bandingkan pesan. | Tanpa katalog hanya satu pesan yang benar. Mulai kosong tersedia tanpa menggulir. |
| T04 · R01 · L02,L24 | Uji nama dengan spasi, lokasi dan master terpilih. | Buat proyek A tanpa master dan B dari master. Nama, tujuan dan sumber cocok. |
| T05 · R01 · L07,L49 | Dari halaman 3 buka Harga, klasik dan kembali. | Pengguna menemukan harga dan kembali ke baris semula tanpa memilih versi UI. |
| T06 · R02 · L07 | Hitung perintah yang tampak pada Galian. | Pada satu pekerjaan tidak ada perintah identik dua kali di area permanen. |
| T07 · R02 · L07,L32 | Buka manual, buka viewer dan tutup kembali. | Proyek manual mendapat seluruh lebar kerja. Tutup model mengembalikan seleksi. |
| T08 · R02 · L10,L16 | Pilih galian dengan dua rincian. Ubah lalu batalkan. | Edit segmen pertama dan kedua sambil melihat pekerjaan, hasil dan tombol selesai. |
| T09 · R02 · L07,L49 | Uji kode 20 karakter, nama 160 karakter dan harga 12 digit. | Tidak ada sel tersembunyi yang menerima fokus. Nilai besar terbaca pada lebar acuan. |
| T10 · R02 · L04,L13 | Bandingkan galian di akar, rekap, ringkasan dan Excel. | Galian menampilkan Rp25.516.750 dan Rp32.572.131,375 dengan arti berbeda dan presisi dijelaskan. |
| T11 · R02 · L11 | Pilih pekerjaan, saring ke nihil, coba salin dan ubah. | Cari kata nihil lalu coba gandakan. Tidak ada mutasi pada pilihan tersembunyi. |
| T12 · R02 · L07,L19 | Pilih baris halaman 2, ubah, buka harga dan kembali. | RAB ke Harga ke RAB memulihkan baris, filter, lipatan dan Urung tanpa melewati batas berkas. |
| T13 · R02 · L07,L11 | Lampung, lompat batas, buka induk lalu hapus filter. | Lompat baris 100 ke 101 dan kembali dengan filter. ID tujuan tetap benar. |

### Pekerjaan, simpan dan harga

| Uji dan lingkup | Skenario pada data uji | Kriteria penerimaan |
| --- | --- | --- |
| T14 · R03 · L08 | Tambah A dan B, anak A.1, simpan kosong, buka ulang. | Simpan dua bab kosong, buka kembali dan periksa jumlah pekerjaan nol. |
| T15 · R03 · L09 | Baris baru tanpa volume, lalu nol, lalu 2,5. | Volume tidak tersentuh tidak pernah menjadi 1. Nol berstatus perlu diperiksa. |
| T16 · R03 · L09 | Input yang sama dari perintah berbeda. Bandingkan ID unik, nilai dan induk. | Bandingkan hasil tombol, menu dan pintasan pada bab sama. Pembatalan tidak menambah baris. |
| T17 · R04 · L09,L48 | Buat baris pada berkas baru. Batal dialog lokasi lalu ulangi. | Batalkan simpan pertama setelah input. Isian tetap ada, tidak ada revisi atau pesan sukses. |
| T18 · R04 · L48 | Klik Simpan pada proyek belum bernama, batal, simpan sah. | Batal lalu simpan lagi. Indikator dan revisi cocok setelah muat ulang. |
| T19 · R04 · L47,L48 | Periksa H4 sebelum dan sesudah Enter, Simpan dan baca ulang. | H4 versi 4 dibaca sebagai 4. Simpan tanpa perubahan tidak membuat duplikat tanpa maksud. |
| T20 · R04 · L09,L48 | Ketik angka tidak sah, tekan Ctrl+S, lalu perbaiki. | Berkas tidak berisi nilai lama dengan pesan seolah perubahan baru sukses. |
| T21 · R05 · L20,L45 | Buka Alur. Bandingkan jumlah di Harga dan Ekspor. | Alur menunjukkan 1 kode pada 2 pekerjaan, 1 pekerjaan langsung. |
| T22 · R05 · L21 | Dinding, 3 m², ubah ke CAT-01 dan bandingkan biaya. | CAT-01 mengubah 3 m² dari Rp360.000 ke Rp150.000. Batal mempertahankan nilai lama. |
| T23 · R05 · L23 | Bandingkan CK dan Galian, alihkan tarif pada salinan. | Galian CK Rp119.772,50 vs proyek Rp104.150 dijelaskan tanpa menggandakan tambahan. |
| T24 · R05 · L19,L22 | Pustaka uji ganda, HSD hilang dan sumber kosong. | Kode ganda, sumber kosong dan komponen putus masing-masing membuka data terkait. |
| T25 · R05 · L26 | Pilih sebagian harga wilayah. Ubah sumber sebelum terapkan. | Ubah sumber di tengah pratinjau. Minta hitung ulang sebelum terapkan. |
| T26 · R05 · L25 | Coba impor, revisi, arsip dan pemulihan master uji. | Arsipkan pada data uji. Proyek lama dan jejak harga tetap terbaca. |

### Impor, biaya dan volume

| Uji dan lingkup | Skenario pada data uji | Kriteria penerimaan |
| --- | --- | --- |
| T27 · R06 · L05,L06 | Impor Lampung, buka enam paket dan hitung selisih. | Cocokkan enam paket peringatan dengan sumber serta REKAP E17. |
| T28 · R06 · L06,L43 | Bandingkan peringatan dengan sumber dan hasil impor. | Tidak ada status bersih hanya karena total cocok. Hitungan harus dapat ditelusuri. |
| T29 · R06 · L15,L39 | Buka kebutuhan pada Lampung dan TPS. | Lampung menunjukkan 0 dari 25.785 terurai. TPS 1 dari 109, tanpa mengekstrapolasi. |
| T30 · R07 · L39,L45 | Baca XML mentah, Excel manual dan penuh, PDF bila memuat tenaga. | Cek pembaca tanpa hitung ulang dan Excel. Pekerja 183,75 OH, mandor 9,31 OH. |
| T31 · R07 · L43,L45 | Uji kosong, tanpa AHSP dan masalah sumber melalui tiap pintu keluar. | Proyek kosong dan kasus berisiko diuji pada tiap format. Tidak ada dokumen final yang lolos diam-diam. |
| T32 · R07 · L44,L46 | Pilih dua paket berbeda, cek nama, tautan dan margin. | Dua proyek dengan nama serupa tidak menimpa berkas. Paket ringkas bebas referensi putus. |
| T33 · R07 · L23 | Uji TPS dan varian token dengan biaya tambahan. | Bandingkan token persis, variasi kapital dan token menempel pada kata. Hasil sesuai kontrak. |
| T34 · R08 · L16 | Dari proyek manual tambah tiga segmen dan kurangi satu bukaan. | Pengguna manual dapat memasukkan beberapa segmen tanpa membuka Model. |
| T35 · R08 · L17 | Rincian 6 dan 4. Aktifkan, batalkan, lepaskan koreksi 8. | Koreksi 8 atas 6+4 menghasilkan 8, bukan 18. Lepas koreksi menghasilkan 10. |
| T36 · R08 · L18 | BBS satu mark, ganti panjang dan profil, periksa stok. | Ubah satu segmen dan verifikasi massa, sisa potong, volume serta biaya tanpa tambahan ganda. |

### BIM dan pelaksanaan

| Uji dan lingkup | Skenario pada data uji | Kriteria penerimaan |
| --- | --- | --- |
| T37 · R09 · L28,L29,L31 | Kelompok empat, inspeksi satu, pilih dua, lalu empat. | Pilih 1 dari 4 untuk inspeksi lalu kirim 4. Hanya daftar konfirmasi yang masuk. |
| T38 · R09 · L27,L29 | Satu host, dua link langsung dan satu bersarang. Ubah filter. | Uji host, dua instance tautan, tautan bertingkat dan bagian dikecualikan. Tidak ada klaim lengkap keliru. |
| T39 · R09 · L30 | Unit campuran, dua metode area dan dua pekerjaan sah. | m² ke m³ ditolak tanpa konversi sah. Plester dan cat dapat berbeda pekerjaan. |
| T40 · R09 · L32,L33 | Uji snapshot baru, lama, salah dokumen dan tanpa sesi. | Sesudah Save As RVT, sorotan lama ditolak. Sesi cocok menyorot semua anggota yang dipilih. |
| T41 · R09 · L34 | Gunakan RVT uji. Bandingkan baca, batal dan transaksi tulis disetujui khusus. | Baca volume tidak memodifikasi RVT. Batal tulis tidak meninggalkan perubahan. |
| T42 · R09 · L27,L49 | Identifikasi data sesi lama dan aktif dalam sandbox. | Pembersihan terpilih tidak menghapus proyek, sesi aktif atau pustaka. |
| T43 · R10 · L35,L36 | Dua minggu, bekukan, ubah volume kerja dan harga. | Baseline lama tetap utuh setelah harga dan volume kerja berubah. |
| T44 · R10 · L37,L38 | Masukkan minggu 1 dan 2, ulangi minggu 2, coba tambah 4. | Total 10, sebelumnya 4, input 3 menghasilkan sisa 3. Duplikat dan kelebihan ditolak. |
| T45 · R10 · L40 | Uji kekurangan, stok cukup dan jadwal parsial. | Kebutuhan 103, stok 10, pesan 5, kemasan 20 memerlukan 5 kemasan baru. |
| T46 · R10 · L39 | Pilih galian, ubah durasi 10 ke 15 hari. | 183,75 OH untuk 10 hari efektif memberi 18,375 setara penuh atau 19 orang tetap dengan asumsi eksplisit. |
| T47 · R10 · L41,L42 | Dua termin, geser penerimaan, bandingkan anggaran dan saldo. | Uji penerimaan tertunda satu periode. Kas berubah tanpa mengubah RAB. |

### Akses, operasi dan tata kelola

| Uji dan lingkup | Skenario pada data uji | Kriteria penerimaan |
| --- | --- | --- |
| T48 · R11 · L07,L50 | Pilih, F2, Esc, Shift+F10, buka detail, tutup dan kembali. | Satu penekanan satu aksi, fokus kembali saat dialog ditutup, tanpa mouse. |
| T49 · R11 · L12 | Tempel blok dengan kode 001, 140.000, 2,50 dan data salah. | Uji TSV, pemisah lokal, angka ambigu, kode ganda dan pembatalan satu batch. |
| T50 · R11 · L07,L49 | Bandingkan empat ukuran dan lima skala, dua monitor. | Pada 970×640 hingga 4K, aksi primer dan sel fokus terlihat, termasuk skala tinggi. |
| T51 · R12 · L49,L48 | Buka berkas sama dua sesi. Simpan nilai berbeda berurutan. | Dua sesi mengubah revisi sama. Sesi kedua tidak menimpa sesi pertama. |
| T52 · R12 · L47,L48 | Siapkan 101 versi, ganggu cadangan di sandbox dan pulihkan. | Uji 101 versi, folder cadangan gagal, versi lebih baru, disk penuh pada sandbox. |
| T53 · R12 · L49 | Uji pasang bersih, upgrade, mundur dan lepas terisolasi. | Upgrade dan mundur pada salinan mempertahankan profil, pintasan, pustaka dan proyek masing-masing. |
| T54 · R12 · L07,L45 | Ulangi proyek kecil, TPS dan Lampung. Ukur waktu tiap tahap. | Laporkan median, p95 dan hasil terburuk per ukuran berkas tanpa mengabaikan percobaan dingin. |
| T55 · R13 · L14,L43,L50 | Beri pengguna tiga kesalahan yang diketahui tanpa arahan. | Pengguna memperbaiki kesalahan dari pesan tanpa menutup formulir atau mengulang input. |
| T56 · R13 · L01,L07,L45 | Bandingkan penilaian teknis dengan pengamatan tugas mandiri. | Setiap perubahan kriteria mempunyai alasan, penanggung jawab dan bukti pengganti yang disetujui. |

### Uji pembulatan tambahan

**T57 · R07 · L13,L45.** Bandingkan konfigurasi tanpa pembulatan dan kelipatan Rp1. Uji batas 0,3749, 0,3750 dan 0,3751 termasuk format negatif untuk selisih. Tampilan yang menggunakan presisi sama identik di aplikasi, Excel dan PDF sesuai kebijakan yang disetujui. Acuan perbandingan ada pada B11 dan A57.

## Pengamatan pengguna tanpa pengarahan

Rekrut awal yang disarankan ialah lima orang yang belum pernah memakai rancangan dan tiga estimator berpengalaman. Tambahkan QS BIM dan pemeriksa dokumen untuk jalur khusus. Ini sesi penemuan masalah, bukan ukuran statistik seluruh pengguna. Pisahkan pengguna yang pernah melihat desain.

| Tugas yang dibacakan | Yang diamati | Tanda gagal |
| --- | --- | --- |
| Buat proyek renovasi tanpa database dan susun dua bab. | Tindakan pertama, jalan buntu, waktu ke lembar kerja. | Mengedit proyek contoh atau dipaksa mengatur model. |
| Hitung dinding 2,5 m², ubah ke 3 dan urungkan. | Lokasi volume, keterbacaan angka dan pemahaman urung. | Salah volume atau nilai setelah buka ulang. |
| Cari harga cat, jelaskan perbedaan, lalu batalkan. | Apakah sumber dan dampak bisa dijelaskan? | Mengira harga pustaka dan harga proyek identik. |
| Temukan baris yang salah dari laporan lalu kembali. | Berapa kali konteks hilang atau menu sama dibuka? | Salah mengoreksi baris atau proyek. |
| Simpan, batalkan lokasi pertama, coba kembali, buka ulang. | Pemahaman status dan lokasi hasil. | Mengira sudah tersimpan atau kehilangan isian. |
| Buat laporan ringkas dan jelaskan nilainya. | Pemahaman biaya langsung, pajak, versi, peringatan dan cakupan. | Mengirim draf sebagai final atau menyebut total yang keliru. |

Fasilitator menanyakan “Apa yang Anda harapkan terjadi?” tanpa menyebut tombol. Catat detik menuju tindakan pertama, total waktu, bantuan, salah klik, kepercayaan pengguna dan bukti hasil. Usulan ambang pilot minimal 4 dari 5 pemula menyelesaikan tiap tugas inti mandiri dan tidak ada kesalahan diam-diam terkait proyek, nominal atau penyimpanan. Satu insiden salah terbit menghentikan penerimaan terlepas dari rata-rata. Bandingkan peserta berpengalaman terhadap R17 dengan urutan versi bergantian dan data setara.

## Matriks lintas perangkat dan waktu

- Ukuran logis 970×640, 1280×720, 1366×768, 1536×864, 1920×1080, 2560×1440 dan 3840×2160. Skala Windows 100%, 125%, 150%, 175%, 200% pada perangkat yang memungkinkan. Catat kombinasi yang menghasilkan ruang lebih kecil dari batas minimum. Jangan menyatakan lulus untuk kombinasi yang tidak dapat dijalankan.
- Uji minimum, paling sering dan maksimum pada seluruh jalur inti. Uji pasangan faktor pada kasus sisanya. Uji dua layar berbeda skala, memperbesar teks, kontras tinggi, keyboard saja dan pembaca layar.
- Pisahkan startup dingin dan hangat. Usulkan 5 pengamatan dingin, 30 pengamatan hangat per skenario untuk median dan p95. Ukur latensi dari masukan sampai hasil benar-benar terlihat. Waktu yang habis tetap dicatat.
- Sasaran awal untuk proyek kecil pada perangkat acuan adalah siap pakai 3 detik, respons seleksi p95 100 ms dan pencarian p95 300 ms. Untuk Lampung, ukur awal dahulu sebelum mengikat batas. Operasi panjang menyatakan tahap dan hasil. Uji pemakaian 2 jam dan 20 siklus buka-tutup untuk tren memori.
- Jangan menyamakan 247 ms satu pemanggilan CLI Lampung dengan waktu buka GUI. Catat penundaan kalkulasi, render, penyimpanan dan pemuatan model secara terpisah.

## Keputusan hasil

Gunakan Lulus, Gagal, Terhalang atau Belum diuji. Bukti yang hilang tidak berubah menjadi lulus. Untuk kegagalan, catat kondisi terkecil, dampak, jalur pemulihan dan uji regresi. Pengukuran dari versi berbeda tidak dapat dipindahkan begitu saja. Tutup temuan setelah ada bukti pemeriksaan ulang yang independen dari pembuat perubahan.

---

[Sebelumnya](10-Integritas.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](12-Roadmap.md)

