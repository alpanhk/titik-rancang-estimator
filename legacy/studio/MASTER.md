# Titik Rancang Studio 5.1 • Database master

## Proyek baru
Pilih Proyek baru dan isi nama serta lokasi. Pilih master. Studio mengingat pilihan terakhir. Periksa tahun, wilayah, biaya umum, keuntungan dan pajak. Persentase awal nol harus disesuaikan dengan kebutuhan proyek. Pilih Buat dari master kemudian Simpan sebagai. Daftar pekerjaan dan baseline dimulai kosong. Salinan harga serta AHSP dapat diedit tanpa mengubah pustaka.

## Pustaka
Analisa CK memuat 2.019 AHSP dan 2.743 harga. Margorejo memuat 2.089 AHSP dan 2.604 harga dengan periode Triwulan I 2025. Wilayah harga kedua sumber dan periode CK belum terverifikasi. Filter wilayah hanya memunculkan sumber yang sudah diberi wilayah. Jangan menganggap tahun anggaran sebagai tahun berlaku harga.

Di Database master pilih Tambah master. Masukkan wilayah, tahun harga, periode dan sumber. Impor workbook yang didukung, .tre3 atau CSV/TSV. Gunakan kode unik, nama dan spesifikasi yang konsisten, satuan, jenis dan harga numerik tanpa pemisah ribuan. Untuk menyimpan versi setelah penyuntingan manual, gunakan Salin pustaka proyek aktif. Hanya harga dan analisis yang disalin. Setiap versi tetap tersedia di %LOCALAPPDATA%\TitikRancang\Masters. Sertakan folder ini dalam cadangan Anda.

Bila master hanya berisi harga, pilih pustaka AHSP tambahan saat membuat proyek. Harga yang tidak cocok tetap mengikuti pustaka AHSP. Tinjau jumlah baris yang dipertahankan sebelum membuat proyek.

## Pembaruan
Buka berkas tersimpan. Buka Database master lalu Pembaruan harga. Pilih wilayah, tahun dan periode. Bila ada beberapa versi, periksa pilihan master. Pencocokan otomatis memeriksa kode, nama, jenis dan satuan. Harga nol, kode ganda dan baris tidak cocok dilewati. Hapus pilihan untuk memilih sebagian. Bandingkan total RAB lalu pilih Tinjau penerapan dan Setujui dan simpan. Aplikasi menyimpan salinan revisi lama di Cadangan-5D, membuat revisi baru dan menandai pembaruan sebagian sebagai campuran. Harga langsung, koefisien, volume dan baseline tetap. Buka kunci harga di Pengaturan proyek jika diperlukan.

Opsional, gunakan Unduh versi CSV untuk alamat HTTPS publik berakhiran .csv yang Anda percayai. Diperlukan curl.exe bawaan Windows. Batas 10 MiB dan 25 detik, tanpa redirect atau token. Pengunduhan dipicu pengguna. Tidak ada sumber harga pemerintah yang diaktifkan otomatis.

Paket internal berisi data referensi privat. Jangan distribusikan tanpa izin.

## Studio 5.2 • Kelola database tanpa proyek
Buka Database master, lalu Kelola database. Pilih versi sumber di Database aktif. Gunakan AHSP, Bahan, Upah atau Alat untuk menelusuri data. Harga pekerjaan dihitung dari komponen dan biaya umum. Bila harga tidak dapat dihitung, periksa kode sumber daya yang belum terhubung. Pemasok menyimpan informasi kontak pada versi master. Perbandingan menampilkan perbedaan harga dasar antarmaster. Riwayat mencatat perubahan dan menyediakan pengarsipan serta pemulihan. Ekspor Excel menghasilkan workbook dari pustaka aktif. Simpan versi baru menjaga sumber asli dan proyek lama.

### Suplemen AHSP
Di tab AHSP pilih Buat suplemen pada analisis induk. Untuk 3.1.3.7 kode pertama adalah 3.1.3.7A bila belum digunakan. Huruf berikutnya B sampai Z, lalu AA, AB dan seterusnya. Bila membuat dari suplemen, kode tetap mengacu pada induk dan isi disalin dari baris yang dipilih. Ubah akhiran, nama pekerjaan, koefisien atau komponen. Periksa satuan dan harga hasil perhitungan, lalu Simpan versi baru. Untuk memakai pustaka ini, pilih versi baru ketika membuat proyek.
Di proyek aktif gunakan Harga & AHSP, Analisis AHSP, Lihat, Buat suplemen. Simpan suplemen hanya menambah analisis pada proyek tersebut. Pilih kode suplemen pada pekerjaan RAB agar masuk dalam cetak AHSP terpakai. Perubahan berikutnya pada induk tidak mengubah koefisien suplemen. Perubahan harga dasar yang dipakai bersama memengaruhi keduanya.

## Studio 5.3 • Pencarian pekerjaan
Di Database master pilih Kelola database lalu AHSP. Gunakan Kategori pekerjaan untuk memilih bidang, kemudian Kelompok pekerjaan untuk mempersempit hasil. Tersedia juga di Harga & AHSP pada tab Analisis AHSP. Kelompok asal tetap disimpan. Grup kustom yang belum dikenali masuk Lainnya. Kategori hanyalah alat navigasi.
Cari dengan beberapa kata, kode atau padanan Indonesia dan Inggris. Misalnya formwork column untuk bekisting kolom, AAC untuk bata ringan dan WC duduk untuk kloset duduk. Centang Cari di komponen untuk menelusuri kode bahan, pekerja atau alat di dalam analisis. Gunakan Suplemen saja untuk menampilkan analisis turunan. Atur ulang mengosongkan pencarian dan filter kategori.
Padanan pencarian dapat mencakup istilah terkait. Pastikan uraian, spesifikasi, mutu dan satuan sesuai sebelum memilih. Pencocokan saat memperbarui harga tetap ketat.
