# 07  Interaksi tabel, keyboard dan mouse

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Kontrak fokus dan penyuntingan

Prioritas masukan dari dalam ke luar ialah dialog sistem, dialog aktif, daftar pilihan, editor sel, grid, lalu aplikasi. Hanya satu lapisan menjalankan satu perintah. Saat mengetik, Ctrl+Z mengurungkan teks terlebih dahulu. Setelah perubahan sel diterapkan, Ctrl+Z mengurungkan operasi proyek terkait. Pengguna mengetahui lingkupnya dari label Urung dan status.

**Keadaan grid.** Belum terpilih → sel aktif → input sementara → validasi → perubahan kerja → penyimpanan → tersimpan atau gagal. Pilihan dan data adalah dua hal berbeda. Memilih, menggulir atau membuka dialog tidak membuat versi proyek. Simpan sebagai tidak boleh memakai draf yang belum selesai tanpa pemberitahuan.

## Pemetaan pintasan yang diusulkan

| Masukan | Saat tabel aktif | Pengecualian atau bukti |
| --- | --- | --- |
| Klik, klik ganda | Pilih sel, lalu edit teks atau buka sumbernya. | Angka turunan tidak berubah menjadi input bebas. |
| Panah | Bergerak satu sel terlihat. | Saat mengetik menggeser kursor teks. Pada pohon buka atau tutup hanya bila kolom struktur aktif. |
| Enter / Shift+Enter | Konfirmasi lalu turun atau naik di kolom sama. | Jika tidak valid, fokus tidak pindah. Pada dialog konfirmasi hanya bila syarat terpenuhi. |
| Tab / Shift+Tab | Berikut atau sebelumnya pada sel yang dapat diedit. | Setelah batas terakhir sediakan jalan keluar ke kontrol berikut. Tidak membuat baris otomatis. |
| Esc | Tutup daftar teratas atau batalkan edit satu sel. | Langkah kedua menutup dialog sesuai kondisi. Tidak membatalkan seluruh proyek. |
| F2 | Edit sel aktif atau buka detail sel turunan. | R17 memakai F2 untuk AHSP di beberapa konteks. Usulkan Alt+Enter untuk detail dan tombol Pilih AHSP. Uji transisi dahulu. |
| Teks angka atau huruf | Mulai ganti nilai di sel yang dapat diubah. | Saat komposisi bahasa aktif jangan memproses Enter sebagai komit sebelum selesai. |
| Ctrl+Enter | Tambah pekerjaan dari induk aktif. | Panggil editor yang sama dengan tombol. Jangan menyisipkan volume 1. |
| Ctrl+Shift+B | Tambah subbab pada induk aktif atau bab di akar. | Dialog menyatakan jalur persis. |
| Shift+panah / Shift+klik | Perluas persegi pilihan dari jangkar. | Pembaca layar memperoleh ukuran dan batas seleksi. |
| Ctrl+panah | Batas kelompok data pada arah terkait. | Lompati kolom tersembunyi. Jangan lompat ke dialog lain. |
| Home / End | Awal atau akhir baris. | Ctrl+Home / End ke awal atau akhir hasil aktif lintas halaman. |
| Page Up / Down | Satu tinggi efektif tabel dengan kolom sama. | Kurangi ruang header dan footer. Jaga fokus terlihat. |
| Ctrl+A | Pertama pilih area data tersaring. | Tampilkan jumlah dan lingkup sebelum aksi massal. Saat edit hanya memilih teks. |
| Ctrl+C | Salin rentang sebagai teks tabular. | Kepala kolom opsional. Rumus eksternal tidak dijalankan. |
| Ctrl+X | Tandai pemindahan data yang dapat diubah. | Hapus asal setelah tujuan diterima. Tolak jika rentang campuran tidak aman. |
| Ctrl+V | Pratinjau untuk blok. Teks biasa saat mengetik. | Ctrl+Shift+E tetap dapat membuka dialog tempel yang sama. |
| Delete | Hapus isi sel yang diperbolehkan. | Menghapus pekerjaan adalah perintah berbeda dengan rincian dampak. |
| Ctrl+D | Saat satu pekerjaan dipilih, duplikasi lewat pratinjau. | Bila kelak ada isi ke bawah, jangan gunakan dua arti diam-diam. Beri perintah eksplisit. |
| Ctrl+Z / Ctrl+Y | Urung / ulangi operasi terakhir yang sah. | Ctrl+Shift+Z alias ulangi. Identitas berkas menjadi batas keras. |
| Ctrl+F / Ctrl+H | Cari / ganti pada kolom teks yang bisa diedit. | Tidak mengganti ID internal, formula, sumber model atau harga terkunci. |
| F3 / Shift+F3 | Hasil berikut atau sebelumnya. | Beri tahu saat kembali ke awal. |
| Ctrl+S | Selesaikan isian, validasi dan simpan berkas. | Bila tidak ada jalur, pilih lokasi. Batal menjaga draf. |
| Ctrl+Shift+S | Simpan sebagai berkas baru. | Sebutkan perlakuan histori sebelum konfirmasi. |
| Ctrl+N / Ctrl+O | Baru / Buka. | Jaga perubahan belum tersimpan dan konteks bila batal. |
| Ctrl+P | Pratinjau cetak. | Tidak langsung mengirim ke printer. |
| F1 / Shift+F10 | Panduan konteks / menu konteks. | Semua aksi klik kanan punya padanan keyboard. |

Ini rancangan, bukan daftar jaminan dukungan R17. Sebelum perubahan pintasan, rekam penggunaan lama pada semua tabel. Selesaikan konflik dengan pintasan Windows dan WebView lalu beri pengumuman perubahan.

## Kelas tabel

| Kelas | Contoh | Perilaku |
| --- | --- | --- |
| Dapat diedit | RAB manual, HSD, komponen, jadwal | Navigasi, input, validasi, seleksi blok dan urung. Kolom turunan tetap terlindungi. |
| Campuran | RAB berbasis AHSP, sumber BIM, pembesian | Sel turunan membuka asal. Perubahan dilakukan pada sumber atau koreksi beralasan. |
| Pemeriksaan | Selisih harga, pemetaan, impor | Centang berarti ikut tindakan. Sorot berarti diperiksa. Pilih semua menyebut cakupan. |
| Baca saja | Rekap, log, histori, laporan | Panah, cari, pilih, salin dan telusuri tetap aktif. Pengetikan tidak mengubah nilai. |
| Hierarki | WBS, pohon model | Indentasi dan semantik induk. Lipat tidak menghapus pilihan. Buka kembali berdasarkan identitas. |
| Matriks waktu | Jadwal, kebutuhan mingguan, progres | Kolom pekerjaan tetap. Unit dan batas minggu terlihat. Navigasi horizontal internal. |

## Menu konteks dan aksi massal

- Sel uraian menawarkan Edit, Salin, Rincian dan Telusuri sumber. Sel volume menawarkan rincian manual, metode model, asal dan koreksi sesuai izin. Sel harga menawarkan lihat analisis, pilih, bandingkan atau tampilkan alasan kunci.
- Baris menawarkan sisip, duplikasi, pindah, salin ke bab, periksa dan hapus. Saat duplikasi tampilkan apa yang tidak ikut, terutama sumber model dan progres. Hapus berisi jumlah anak, tautan serta dampak nilai.
- Judul kolom menawarkan urut, filter, sesuaikan lebar, sembunyikan, bekukan dan pulihkan. Pengurutan tampilan tidak menulis ulang WBS. Kolom wajib tak boleh hilang semua.
- Drag mempunyai alternatif Pindah ke. Selama pemindahan, tampilkan tujuan dan nomor baru. Penolakan mengembalikan urutan lama. Pindah ke keturunan sendiri ditolak.

## Aturan salin-tempel

1. Baca tabel tanpa mengeksekusi ekspresi. Tampilkan tujuan dan nomor baris asal. Bedakan angka negatif sah pada koreksi dari masukan yang tidak diizinkan.
2. Kenali tab, baris kosong, tanda kutip dan header. Minta pilihan bila pemisah atau locale ambigu. Teks kode 001 dipertahankan.
3. Untuk uang, 140.000 berarti 140000 dan 1.234,50 berarti 1234,50. Untuk ukuran, gunakan parser ukuran. Tampilkan interpretasi sebelum menerapkan titik yang ambigu. Jangan mengubah nama menjadi angka.
4. Periksa izin, kode, satuan, area yang dilindungi, duplikat dan analisis. Tampilkan sebelum, sesudah dan alasan ditolak. Tindakan standar batal seluruh batch bila ada kesalahan.
5. Jika pengguna memilih yang valid saja, nyatakan jumlah masuk serta daftar yang tidak masuk. Simpan satu aksi urung pada berkas sama. Nominal dan jumlah baris harus cocok setelah buka ulang.

## Uji akses dan batas

Uji pembaca layar pada baris induk dan anak, perubahan unit, status simpan, kesalahan dan progres. Saat panel ditutup, fokus kembali ke sel pemicu meskipun nomor halamannya berubah. Uji pilihan dari baris 99 hingga 102, kolom yang dipindah, scroll ketika mengetik, tombol tertahan, input desimal dengan numpad dan dua monitor. Aksi hapus, simpan dan terbit tidak boleh berulang karena tombol tertahan.

## Pemeriksaan khusus aksesibilitas

Dari inventaris TSX ada 43 dari 351 deklarasi button, 44 dari 76 input dan 11 dari 36 select tanpa teks langsung, aria-label maupun title yang terbaca melalui tiga kolom inventaris. Ini daftar prioritas pemeriksaan, bukan 98 pelanggaran. Nama bisa berasal dari teks dinamis, pembungkus label atau aria-labelledby. Sebaliknya, adanya title tidak otomatis membuktikan aksesibilitas. Gunakan ID UI di Kontrol-UI.csv dan periksa nama terhitung saat kontrol benar-benar tampil.

| Situasi pengamatan | Bukti yang dibutuhkan | Kriteria gagal |
| --- | --- | --- |
| Baris dengan banyak tombol yang sama | Pembaca layar menyebut tindakan dan identitas pekerjaan. Uji dua baris berturut-turut. | Pengguna tidak tahu tindakan akan mengenai baris mana. |
| Checkbox pemilihan grup | Umumkan status tidak ada, sebagian atau seluruh anggota. Sebutkan jumlah terpilih. | Centang induk tampak penuh saat hanya sebagian terpilih. |
| Editor sel berangka | Sebutkan kolom, unit dan posisi, baca perubahan serta sebab penolakan. | Error hanya berupa warna atau fokus lompat ke baris berikut. |
| Layar penuh dan dialog | Periksa Esc bertahap, kembali ke pemicu, tombol tutup dan akses ulang dengan keyboard. | Pengguna terjebak atau seluruh draf hilang karena satu Esc. |
| Tabel disaring atau berpindah halaman | Hitungan hasil diumumkan sekali setelah pencarian stabil. Fokus tetap pada target. | Pengumuman berulang menimpa input atau aksi bekerja pada baris tersembunyi. |
| Perubahan posisi dan skala | Amati fokus pada pergantian monitor dan membuka panel kanan. | Sel fokus, jumlah uang atau tombol konfirmasi tertutup oleh elemen tetap. |

Uji salah satu tabel dari setiap kelas. Catat nama kontrol sebagaimana terbaca pengguna, nomor baris, alat pembaca layar, konfigurasi skala dan jalur keluar. Bila komponen dipakai ulang, pastikan perbaikan di satu halaman tidak menghilangkan label khusus pada halaman lain.

---

[Sebelumnya](06-Layar.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](08-Aturan-Bisnis.md)

