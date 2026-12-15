# 12  Urutan pengembangan dan keputusan persetujuan

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Status keputusan

**Berhenti di audit dan spesifikasi.** Tidak ada izin implementasi, pembuatan prototipe, perubahan proyek, migrasi, pemasangan, pembelian atau publikasi. Nama tahap berikut merupakan usulan urutan kerja. Tidak ada tenggat, anggaran, nomor rilis, penyedia atau alokasi personel yang dianggap telah disetujui.

## Urutan keputusan pemilik

| Keputusan | Rekomendasi dan akibat | Jika belum disetujui |
| --- | --- | --- |
| D01 • Ruang utama | Tabel penuh, 7 kolom pokok, satu total akhir, model dan rincian atas permintaan. Ubah syarat 61/39 tetap menjadi pembagian ketika panel dibuka. | Jangan ubah kontrak visual atau menyatakan rancangan final. |
| D02 • Makna simpan | Draf lokal terpisah, Simpan membuat versi berkas, penerbitan dan baseline terpisah. Pertimbangkan pilihan lain bila otomasi simpan wajib. | Jangan mengubah transaksi, histori maupun format berkas. |
| D03 • Struktur bab | Bab independen termasuk kosong, ID stabil, jalur impor lama tetap terbaca. Perlu uji migrasi dan mundur. | Jangan membuat baris dummy atau menyimpan struktur baru ke berkas lama. |
| D04 • Sumber dan harga | Pertahankan rumus yang teruji. Ungkap metode tarif, unit, sumber, koreksi dan status harga langsung. Validasi kebijakan pajak oleh pihak berwenang proyek. | Tidak mengganti tingkat tarif maupun menafsir ulang biaya kontrak. |
| D05 • Pintasan | Uji F2 sebagai edit dan akses AHSP melalui kolom khusus. Sediakan transisi bagi pengguna lama. | Pintasan R17 tetap berlaku sampai hasil uji dan keputusan. |
| D06 • Model | BIM opsional, metode per pekerjaan, anggota grup dapat ditelusuri. Konfirmasi khusus tindakan tulis RVT. | Jangan mengubah atau memasang konektor. |
| D07 • Dokumen | Satu jalur pemeriksaan dan pemilihan paket. Angka sama pada pembaca yang didukung. Draf dibedakan tegas. | Tunda penerbitan dari kandidat yang belum teruji. |
| D08 • Kompatibilitas | Pertahankan kemampuan lama selama migrasi. Pindahkan akses ke lokasi yang disepakati sesudah fungsi pengganti terbukti. | Tidak menghapus modul, profil, format, kontrol atau pintasan pengguna. |
| D09 • Lingkup tambahan | Kalkulator bergambar, rekomendasi regu dan perluasan jadwal diprioritaskan setelah tugas inti berhasil. | Tidak menjadi syarat rilis inti kecuali diputuskan. |
| D10 • Persetujuan kerja | Pisahkan persetujuan spesifikasi, uji rancangan, perubahan kode, uji langsung dan pemasangan. | Persetujuan membaca dokumen tidak memulai pekerjaan teknis. |

## Tahap dan syarat keluar

| Tahap usulan | Isi serta pemilik fungsi | Bukti keluar |
| --- | --- | --- |
| 0 • Audit | QA dan produk meninjau A01–57, R01–13 dan batas pembuktian. Lengkapi audit manusia yang belum terjangkau. | Register disetujui atau diberi revisi. Keputusan D01–D10 memiliki status. Dokumen ini belum menutup tahap dengan sendirinya. |
| 1 • Validasi alur | Setelah izin khusus, desain dan estimator menguji alur kosong, data lama, galian dan Lampung. Jangan mengedit produk. | Hasil tugas mandiri dan masalah tercatat. Pemilik menyetujui navigasi serta perilaku simpan sebelum implementasi. |
| 2 • Kontrak keselamatan | Sesudah izin implementasi, penanggung jawab data menetapkan aturan angka, versi, draf, identitas dan kompatibilitas. | Uji biaya, simpan, konflik, cadangan dan pembacaan lama lulus pada salinan. |
| 3 • Alur inti | Produk dan antarmuka memprioritaskan Baru, RAB penuh, editor terpadu, bab, keyboard dan pemulihan posisi. | T01–T20 dan T48–T50 pada data kecil dan besar, tanpa kehilangan akses fitur lama. |
| 4 • Harga dan dokumen | Estimator dan QA memeriksa HSD, AHSP, kelompok, selisih harga, cakupan, impor dan keluaran. | T21–T33 serta T57. Galian, Lampung dan TPS direkonsiliasi. Dokumen parsial diberi status. |
| 5 • Volume dan BIM | QS dan koordinator BIM memeriksa rincian, pembesian, kelompok, link, sinkronisasi dan tindakan tulis terpisah. | T34–T42 pada salinan dan sesi Revit yang sesuai. Perilaku manual tetap mulus tanpa Revit. |
| 6 • Pelaksanaan | Perencana dan pengendali biaya menguji jadwal, perubahan, kebutuhan dan kas. | T43–T47, baseline lama utuh. Fitur tambahan yang belum disetujui dicatat terpisah. |
| 7 • Uji menyeluruh | QA menjalankan regresi fungsi lama, aksesibilitas, pengguna, beban, recovery, instalasi dan mundur. | T51–T56 dan seluruh kasus terdampak diulang. Hasil lintas versi dipisahkan. |
| 8 • Keputusan rilis | Pemilik meninjau daftar sisa, bukti manusia, kecocokan konektor dan jalur mundur. | Persetujuan eksplisit atas kandidat spesifik. Instalasi atau distribusi memerlukan mandat yang sesuai. |

## Prioritas berdasar risiko

**Lebih dahulu.** Perjelas total, batalkan alarm simpan palsu, cegah volume 1 tanpa maksud, lindungi data ketika berpindah dan cegah klaim kebutuhan lengkap dari harga langsung. Ini mengurangi kemungkinan keputusan biaya yang salah.

**Setelah alur benar.** Perbaiki kepadatan, label, konsistensi pintasan, pemilihan, daftar master dan cetak. Kerjakan lintas modul agar pengguna tidak belajar pola baru di tiap halaman. Pekerjaan visual harus didahului persetujuan desain walaupun implementasinya dilakukan bertahap.

**Tahan perluasan.** Jangan memakai jumlah fitur atau banyaknya worksheet sebagai ukuran kematangan. Evaluasi kalkulator disiplin, pengaturan regu dan integrasi tambahan menggunakan manfaat terukur terhadap tugas nyata.

## Pengendalian perubahan

Setiap paket kerja kelak perlu menyebut temuan dan kebutuhan, layar terdampak, fungsi lama yang dipertahankan, kondisi batal, data yang dapat berubah, skenario penerimaan, tangkapan sebelum/sesudah, dampak kinerja serta cara kembali. Satu penanggung jawab yang ditetapkan pemilik memeriksa konsistensi seluruh layar. Pengembang tidak mengesahkan kenyamanan hasilnya sendiri.

Jika desain baru bertentangan dengan tes lama, pisahkan aturan teknis dari asumsi visual. Contoh pembagi panel harus tetap bisa digunakan dengan mouse dan keyboard ketika tampil. Syarat selalu terlihat sejak awal perlu keputusan baru. Catat tes lama, alasan, persetujuan, pengganti dan hasil. Jangan menurunkan standar perlindungan transaksi atau identitas model.

## Formulir keputusan

| Paket | Status saat audit | Data keputusan yang diperlukan |
| --- | --- | --- |
| Validasi temuan dan batas | Menunggu tinjauan | Koreksi fakta, kebutuhan yang hilang, prioritas dan bukti. |
| Rancangan dan evaluasi pengguna | Belum diizinkan | Daftar tugas, pengguna dan batas data uji. |
| Implementasi | Belum diizinkan | Dokumen versi disetujui, daftar modul, ruang kerja dan syarat berhenti. |
| Migrasi dan Revit langsung | Belum diizinkan | Salinan, versi, batas baca atau tulis serta jalan pemulihan. |
| Instalasi dan publikasi | Belum diizinkan | Hash kandidat, bukti penerimaan, sasaran dan persetujuan terpisah. |

## Urutan membaca untuk pemilik

Mulai dari dua gambar dan hasil biaya di dokumen 01. Tinjau perjalanan manual pada 04 dan tabel utama L07–L10 pada 06. Periksa contoh biaya di 08 dan kebijakan simpan di 10. Gunakan 11 untuk menentukan bukti yang harus diserahkan sebelum menerima perubahan. Tandai keputusan yang sesuai di Lampiran/Keputusan.csv. Tidak ada tindakan otomatis dari pengisian dokumen.

---

[Sebelumnya](11-Pengujian.md) · [Daftar dokumen](01-Audit.md)

