# 05  Sistem desain untuk aplikasi desktop

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Prioritas visual

Di layar RAB, mata pengguna seharusnya menemukan proyek aktif, pekerjaan yang sedang dihitung, lalu dampak ke total. Letakkan perintah berkas di atas, alat tabel pada satu baris di bawah, tabel di tengah, serta status dan total di bawah. Saat model tertutup, tabel memakai seluruh lebar yang tersedia. Hilangkan petunjuk panjang setelah pengguna mulai bekerja.

Spesifikasi berikut adalah usulan untuk diuji pada Windows. Nilai dalam piksel logis, bukan ukuran perangkat keras. Tidak ada kode UI atau prototipe yang disertakan.

## Tata letak dan kepadatan

| Bagian | Ukuran awal | Aturan |
| --- | --- | --- |
| Identitas dan menu | 44–52 px | Nama proyek menyerap ruang, nama panjang dapat dibuka penuh dengan mouse atau keyboard. Revisi dan draf tetap terlihat. |
| Perintah | 40–48 px | Satu baris, kelompok tambah, urung, pencarian, tampilan. Hindari ribbon kedua saat pengguna tidak berpindah tugas. |
| Kepala tabel | 32–36 px | Lengket dalam wadah tabel, label unit serta jenis harga jelas. Tidak menutupi sel fokus. |
| Baris | 28 rapat, 34 standar, 42 lega | Pengaturan per pengguna. Teks panjang dapat membuka tinggi tambahan. Mode sentuh menggunakan target lebih besar. |
| Panel bawah | 40–52 px | Jumlah pekerjaan, ringkasan masalah, status dan total akhir. Nilai langsung tetap diberi label terpisah. |
| Margin dan jarak | 4, 8, 12, 16, 24, 32 px | Gunakan 4 untuk isi padat, 8 antaraksi, 16 batas panel, 24 antarbagian. |
| Dialog singkat | 400–520 px | Satu kolom dan satu keputusan utama. Tombol aksi tetap terjangkau. |
| Dialog kompleks | 640–900 px atau ruang penuh | Pencarian dan ringkasan pilihan tidak hilang saat daftar digulir. Tinggi awal maksimal 90% area kerja. |
| Rincian | 30–38% bila lebar cukup | Jangan aktif bersama panel model di layar sempit. Bisa dipindah atau ditutup dan kembali ke sel. |
| Viewer | Proporsi terakhir saat dibuka | Bila tabel tidak cukup lebar, gunakan tampilan bergantian. Tidak memaksakan pembagian 61/39. |

Target awal di 1366 × 768 adalah setidaknya 15 baris standar terbaca pada tabel panjang tanpa modal, dan 11 baris pada 970 × 640. Ukur area konten sesudah bingkai Windows, bilah sistem dan skala. Bila gagal, kurangi dekorasi sebelum memperkecil teks.

## Tipografi dan angka

- Gunakan satu keluarga sans-serif lokal yang mendukung angka tabular, Rp, Ø, m², m³ dan simbol selisih. Evaluasi font yang sudah dibundel sebelum menambah font baru. Usulan cadangan Segoe UI.
- Teks tabel 13–14 px, label 13 px, informasi pendukung minimal 12 px, judul 18–22 px. Gunakan bobot biasa untuk data dan semitebal untuk subtotal. Hindari huruf kapital pada semua label panjang.
- Uraian rata kiri. Kode kiri dengan lebar stabil. Satuan tengah. Angka rata kanan. Rupiah di judul kolom atau pada nilai ringkasan. Tampilkan selisih positif dan negatif dengan tanda dan teks.
- Bedakan kosong, nol, belum dihitung, tidak berlaku, dan data lama. Contoh tanda pisah untuk tidak berlaku dengan keterangan aksesibel. Tidak boleh mengganti data kosong dengan nol.
- Saat edit tampilkan presisi asli dan contoh format lokal. Sel yang terlihat dibulatkan tetap dapat membuka nilai penuh, sumber dan rumusnya.

## Warna semantik yang diajukan

| Peran | Nilai | Pemakaian dan pasangan |
| --- | --- | --- |
| Kanvas / panel | #FFFFFF dan #F4F7F9 | Latar tabel dan pengelompokan ringan. Hindari kartu di dalam kartu. |
| Teks primer | #152C3C | Uraian dan nilai di latar putih. |
| Teks sekunder | #526675 | Keterangan yang tetap penting di latar terang. |
| Aksi utama | #00695E | Teks putih pada tombol utama. Gunakan satu aksi utama per konteks. |
| Pilihan | #E4F5F1 | Teks primer dan garis fokus #00695E. Garis tetap terlihat saat kehilangan fokus. |
| Bab | #E1EDEE | Teks #154C50, ikon bukaan dan indentasi. |
| Peringatan | #864000 | Teks pada #FFF6E8 disertai ikon serta label penyebab. |
| Kesalahan | #9F2C17 | Teks pada #FFF4F2, sambungkan penjelasan ke bidang. |
| Garis struktur | #D8E1E6 | Pemisah ringan. Kontrol yang wajib dikenali memakai bingkai lebih kuat. |

Target kontras teks biasa minimal 4,5 banding 1. Indikator fokus dan batas kontrol penting minimal 3 banding 1 terhadap warna di sekitarnya. Angka ini adalah target desain internal. Uji keadaan hover, fokus, pilihan, tekanan, nonaktif dan kontras tinggi sebelum persetujuan visual.

Pemeriksaan numerik atas pasangan yang diajukan memberi rasio 14,41 untuk teks primer di putih, 5,97 untuk teks sekunder, 6,60 untuk aksi utama, 8,04 untuk bab, 7,13 untuk peringatan dan 6,84 untuk kesalahan. Rasio ini hanya untuk pasangan warna yang ditulis di atas. Ukur kembali warna aktual di layar setelah ada rancangan yang diizinkan.

## Komponen dan kondisi yang harus dirancang

| Komponen | Perilaku normal | Saat terganggu |
| --- | --- | --- |
| Tombol | Kata kerja dan objek. Ikon konsisten, mudah dibedakan, ada nama aksesibel. | Nonaktif dengan alasan yang dapat dibaca. Saat diproses abaikan klik kedua tanpa menghilangkan fokus. |
| Pencarian | Label dan contoh. Jumlah hasil, hapus pencarian, navigasi hasil. | Hasil nihil menawarkan reset dan kembali. Permintaan lama tidak mengganti hasil terbaru. |
| Dropdown | Tampilkan pilihan aktif dan satuan. Daftar panjang dapat dicari. | Pilihan tidak kompatibel menjelaskan sebab. Tidak mengganti harga otomatis. |
| Input | Label permanen, bantuan dekat bidang dan format angka lokal. | Jangan menghapus input salah. Fokus kesalahan pertama setelah validasi. |
| Baris | Pilih dengan warna, garis dan penanda aktif. Pembaca layar memperoleh nama kolom dan baris. | Data lama hanya-baca memiliki tindakan yang aman. Induk terlipat tetap menunjukkan subtotal. |
| Modal | Judul tindakan, target, isi terpendek, Batal dan aksi utama. | Fokus terkurung dalam dialog, Esc sesuai konteks, kembali ke pemicu. Jangan menumpuk dialog biasa. |
| Pemberitahuan | Sukses ringan di status. Pengguna dapat membuka hasil. | Kesalahan penting menetap sampai diselesaikan atau diakui. Tidak bergantung pada pesan yang lenyap. |
| Proses panjang | Tampilkan tahap, jumlah selesai, dan opsi batal bila aman. | Jika sudah menulis transaksi, tampilkan penyelesaian yang sedang berlangsung. Jangan menjanjikan batal yang tidak mungkin. |
| Grafik | Nama metrik, unit, periode, legenda dan padanan tabel. | Satu data cukup berupa angka. Tidak menggambar kurva aktual untuk minggu belum dilaporkan. |
| Keadaan kosong | Satu kalimat tentang langkah pertama dan satu jalur tindakan. | Bedakan belum ada data, filter kosong, tidak terkoneksi dan gagal memuat. |

## Adaptasi layar dan disiplin pengembangan

Pada lebar besar, ruang ekstra diberikan ke uraian dan angka, kemudian panel atas permintaan. Pada lebar menengah, pindahkan aksi sekunder ke menu. Pada lebar minimum, rincian menjadi bidang bergantian dan pengguna dapat kembali ke posisi awal. Di bawah batas jendela, jaga dialog tetap dapat digulir dan ditutup. Jangan menganggap uji bernama Mobile sebagai bukti ada produk seluler.

Pindah monitor harus mempertahankan ukuran logis, posisi yang terlihat dan skala font. Uji pembesaran Windows hingga 175% dan pembesaran teks 200% secara terpisah. Hindari animasi wajib, informasi hanya saat hover dan perubahan posisi ketika hasil datang. Simpan pengaturan kepadatan dan kolom per pengguna dengan tombol Pulihkan tampilan bawaan. Jangan menyimpan preferensi sebagai revisi biaya.

## Contoh bahasa

| Kondisi | Pesan usulan | Tindakan |
| --- | --- | --- |
| Harga hilang | Harga mandor belum tersedia untuk galian 2.1. | Buka harga mandor |
| Konflik satuan | Pekerjaan memakai m². Sumber yang dipilih memakai m³. | Pilih sumber lain |
| Batal simpan | Penyimpanan dibatalkan. Isian masih tersedia. | Kembali ke isian |
| Gagal simpan | Berkas belum diperbarui. Folder tujuan tidak dapat ditulis. | Pilih lokasi lain |
| Data lama | Model berubah sejak pembacaan terakhir. RAB belum diperbarui. | Bandingkan perubahan |
| Filter kosong | Tidak ada hasil untuk kata ini. Data proyek tetap ada. | Hapus filter |

Pesan hanya digunakan bila keadaan dan jaminan yang disebut benar-benar telah diverifikasi oleh aplikasi.

---

[Sebelumnya](04-Alur.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](06-Layar.md)

