# 08  Aturan biaya, volume dan laporan

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Dasar penilaian

Rumus berikut menjelaskan implementasi R17 dan konsekuensi antarmuka. Persentase pada contoh berasal dari berkas uji. Audit ini tidak menetapkan tarif pajak yang harus digunakan, kepatuhan kontrak, atau kewajaran harga pasar. Perubahan rumus memerlukan keputusan tersendiri dan uji regresi.

## B01–B10 · Mesin hitung dan pemeriksaan

| Aturan | Perilaku yang terbaca | Perlakuan yang diusulkan |
| --- | --- | --- |
| B01 Identitas | engine.rs 152–207 memeriksa identitas, kode, uraian dan satuan. Kode AHSP boleh digunakan berulang. | ID internal stabil. Pisahkan kode pekerjaan, nomor struktur dan kode AHSP. Uji kapital, spasi, nol awal serta kode silang. |
| B02 Volume | lib.rs 48–52 mengambil override_qty jika ada. Selain itu, jumlah rincian manual ditambah nilai seluruh bacaan. | Di rincian tampilkan jumlah sumber, koreksi dan nilai dipakai. Wajibkan alasan koreksi. Volume tidak positif ditandai bermasalah. |
| B03 Bacaan | measure.rs 51–68 memakai kuantitas sumber, atau hasil perkalian dimensi positif saat pilihan 2. Bila dimensi tidak tersedia jalur ini kembali ke kuantitas sumber. | Bedakan ketidaktersediaan dari persetujuan dimensi. Tinjau selisih di atas toleransi 0,000001 × maksimum dari nilai mutlak hasil dimensi dan 1. |
| B04 Harga langsung | Jika analisis kosong, HSP berasal dari harga item. Harga tidak positif atau sumber kosong masuk pemeriksaan. | Tidak boleh dianggap lengkap hanya karena ada nominal. Bedakan harga survei, penawaran dan nilai paket. |
| B05 Harga analisis | Komponen = koefisien × HSD / pembagi positif. Pembagi tidak positif kembali ke 1 dalam hitungan. Pemeriksaan menolak pembagi negatif. | Tampilkan pembagi efektif. Nilai 0 dari format lama perlu definisi sebelum migrasi. Jangan mengoreksi data lama diam-diam. |
| B06 Pembulatan | Jika round_components aktif, komponen dibulatkan dua desimal sebelum penjumlahan. Tarif analisis efektif diterapkan sesudahnya. | Jangan gunakan nilai tampilan sel yang sudah dibulatkan untuk kalkulasi lanjutan. Uji titik setengah. |
| B07 Tambahan | Jika overhead atau profit proyek positif, tarif AHSP dinonaktifkan. Jika keduanya nol, tarif masing-masing analisis digunakan. | Tampilkan dua pilihan dengan contoh dan beda rupiah. Harga langsung yang sudah termasuk tambahan perlu tinjauan sendiri. |
| B08 Harga hilang | Indeks mengambil entri pertama per kode. Analisis atau sumber tidak ditemukan dapat memberi kontribusi nol sebelum validasi. | Hentikan status final bila sumber bermasalah. Jumlah sementara menyebut cakupan yang belum lengkap. |
| B09 Total langsung | D = jumlah volume efektif × HSP seluruh item. Subtotal kelompok adalah agregat anak, bukan pekerjaan tambahan. | Penyaringan, pemindahan, pengurutan dan lipatan tidak mengubah D. Tampilkan nilai pilihan secara terpisah. |
| B10 Pajak dan akhir | X = nilai langsung item [NONPPN]. S = D × (1 + (overhead + profit)/100) + SMKK. Dasar = S − X. Total mentah = S + dasar × pajak/100. | X tetap termasuk subtotal. Jika pembulatan positif, bagi dengan kelipatan, bulatkan turun atau terdekat sesuai opsi, lalu kalikan kembali. Tampilkan koreksi pembulatan. |

Sumber utama src/lib.rs 84–214 dan src/engine.rs 152–276 di pohon sumber R17. Token [NONPPN] peka kapital dan tidak menempel huruf, angka atau garis bawah. Pemotongan dasar hanya sebesar nilai langsung X. Konsekuensi tambahan pada item tersebut perlu persetujuan kebijakan biaya sebelum diubah.

## B11 · Rekonsiliasi galian

| Tahap | Input atau rumus | Hasil |
| --- | --- | --- |
| Pekerja | 0,75 OH/m³ × Rp130.000 | Rp97.500/m³ |
| Mandor | 0,038 OH/m³ × Rp175.000 | Rp6.650/m³ |
| HSP | 97.500 + 6.650 | Rp104.150/m³ |
| Langsung | 245 × 104.150 | Rp25.516.750 |
| Biaya umum | 5% × 25.516.750 | Rp1.275.837,50 |
| Keuntungan | 10% × 25.516.750 | Rp2.551.675 |
| S dan dasar | SMKK 0, X 0 | Rp29.344.262,50 |
| Pajak konfigurasi | 11% × 29.344.262,50 | Rp3.227.868,875 |
| Total | Tanpa kelipatan pembulatan | Rp32.572.131,375 |
| Perbedaan tampilan | Total akhir dikurangi D | Rp7.055.381,375 |

Kebutuhan pekerja 183,75 OH dan mandor 9,31 OH. Nilai tenaga masing-masing Rp23.887.500 dan Rp1.629.250. Pada ekspor H1, Kebutuhan G7 mengambil RAB G7, H7 mengambil koefisien AHSP efektif, I7 mengalikan keduanya. Tenaga F7 menjumlah I7. XML menyimpan nol pada F7 dan F8. Hitung ulang Excel baca-saja yang dilakukan sebelumnya dalam percakapan menghasilkan angka OH di atas. Audit ini mengulang pembacaan XML, perhitungan terpisah serta kalkulasi penuh Excel pada salinan baca-saja. Hash sebelum dan sesudah cocok. Cache nol lain belum tentu salah.

### A57 · Selisih satu sen pada hasil yang dibaca

| Media | Nilai | Bukti |
| --- | --- | --- |
| Hitung desimal | 32.572.131,375 | 245 × 104.150 × 1,15 × 1,11 |
| CLI dan XML awal E16 | 32572131.374999996 | Representasi sedikit di bawah titik setengah |
| Excel setelah kalkulasi penuh | 32572131.375 | Tampilan asli Rp 32,572,131.38 di E16 dan B16 |
| PDF ringkas R17 | Rp 32.572.131,37 | Teks dan render sampul revisi 2 |

![Galian. Tampilan PDF ringkas R17, hasil pemeriksaan baru](Bukti/Galian-cover.png)

Perbedaan pemisah mengikuti lokal. Perbedaan digit terakhir tetap ada setelah dinormalisasi. Bukti mendukung sensitivitas terhadap representasi angka pada batas setengah. Belum diisolasi seluruh jalur format di runtime GUI. Tetapkan presisi bisnis di satu tahap, simpan nilai audit sebelum pembulatan dan uji T57. Jangan membenarkan perbedaan tampilan dengan toleransi mesin.

Dari delapan permintaan laporan CLI pada empat salinan, empat PDF ringkas berhasil dengan teks DRAF, tiga PDF AHSP berhasil tanpa teks DRAF yang terdeteksi dan AHSP NSMTS tidak menghasilkan dokumen. Galian ringkas memuat DRAF walau menyebut 0 temuan dan 0 catatan. Status hasil cetak perlu dipisahkan dari status validasi. Bukti ini tidak memastikan jalur GUI identik.

## B12 · Impor Lampung

Sumber lokal (LPG) RAB SR IIIB LAMPUNG TAHAP 1 rev3.xlsx. Dari 195 lembar, REKAP E14 menyimpan 405.925.052.098,31274 dan E15 menyimpan 388.653.947.901,67279. E16 kosong. Rumus di E17 membulatkan jumlah E14 sampai E16 menjadi Rp794.579.000.000. CLI R17 membaca salinan sumber dan salinan proyek dengan total sama. Angka sumber dibaca dari cache, tanpa memperbarui referensi eksternal.

| Temuan | Makna bagi pemeriksa | Langkah sebelum terbit |
| --- | --- | --- |
| 25.785 pekerjaan, 0 AHSP dan 0 HSD | Harga langsung dapat mereproduksi rekap. Tidak ada basis penguraian kebutuhan dari analisis. | Laporkan cakupan nol dan sumber. Tautkan analisis yang memang disetujui secara terpisah. |
| RKP SELATAN baris 15 dan 25 | Importir melaporkan selisih detail Rp1.500.000 dan Rp89.960.156,86. Subtotal dipertahankan sebagai LS. | Tinjau formula dan unit. Jangan sekaligus memasukkan LS dan rincian pengganti. |
| Kedua wilayah baris 38 dan 40 | Empat agregat land development serta PLN dan perizinan berasal dari formula gabungan. | Catat sel penyusun. Keluarkan dari klaim penguraian penuh. |
| Bobot 80,52% dan 80,77% | Bobot sumber yang terbaca belum 100%. | Periksa penyebut dan paket yang tidak teralokasi sebelum membuat baseline. |
| Tujuh baris perlu verifikasi | Deskripsi atau satuan kosong atau diwarisi menurut importir. | Buka baris asal dan minta keputusan. Jangan mengarang satuan. |
| 2.505 galat dan 902 referensi | Jumlah dilaporkan importir, belum dihitung ulang per alamat. Kelompok bisa beririsan. | Jangan menjumlahkan sebagai baris unik atau mengambil angka cache sebagai nilai yang disahkan. |
| Satu masalah identitas | Nama dan alamat perlu dilengkapi menurut keluaran CLI. | Jangan menandai RAB siap terbit sesudah rekonsiliasi nominal saja. |

Tidak ada dasar untuk menggabungkan hitungan pekerjaan dari versi importir yang berbeda. Bekukan hash sumber, cara impor, jumlah baris input, jumlah keluaran, paket, baris yang diabaikan dan alasan per perubahan.

## B13–B19 · Perencanaan dan keluaran

| Topik | Aturan dan dampak | Contoh uji |
| --- | --- | --- |
| B13 Kebutuhan | control.rs mengakumulasi volume × koefisien / pembagi per kode. Item langsung dilewati. Penambahan waste baru harus eksplisit. | Hitung kebutuhan per minggu lalu total. Jangan menambah susut yang sudah ada pada koefisien. |
| B14 Pengadaan | Stok tersedia = stok + sudah dipesan. Kekurangan adalah maksimum nol dan kebutuhan dikurangi tersedia. Kemasan dibulatkan ke atas. | 103 − 10 − 5 = 88 unit. Lima kemasan isi 20 memberi sisa 12. Tanggal pesan dari awal minggu kebutuhan dikurangi tenggang. |
| B15 Pembesian | Massa = jumlah panjang segmen × jumlah batang × kg/m. Jika kg/m tidak diberikan, gunakan massa jenis profil × π × (diameter mm/2000)². | Bandingkan kg kontrak dengan pembelian batang standar. Jangan menambah sisa potong dua kali. |
| B16 Baseline | Label dan pemeriksa wajib, inspeksi bersih, jumlah langsung positif dan jadwal setiap pekerjaan tersedia. Periksa kecocokan jumlah mingguan dengan volume. | Perubahan biaya kerja tidak mengubah HSP, volume dan jadwal acuan yang sudah dibekukan. |
| B17 Realisasi | Minggu 1–520, volume tambahan nonnegatif, bukti dan pemeriksa. Satu entri per ID per minggu dan total tidak melampaui acuan di luar toleransi. | 10 rencana, 4 lalu 3 tercatat. Sisa 3. Entri kedua pada minggu sama ditolak. |
| B18 Kurva | Bobot mengikuti biaya langsung baseline. Rencana dan aktual kumulatif memakai HSP baseline. Minggu tanpa laporan dapat tidak mempunyai titik aktual. | Dua pekerjaan Rp30 dan Rp70. Pekerjaan pertama selesai memberi 30%, bukan 50%. Uji ketika tidak ada laporan minggu berikut. |
| B19 Regu dan kas | Usulan regu = OH dibagi hari efektif pekerjaan. Pisahkan biaya skenario riil. Saldo akhir = saldo awal + masuk − keluar. | Ubah waktu pembayaran tanpa mengubah biaya RAB. Beda waktu pembayaran tidak sama dengan penghematan. |

## Kontrak keluaran

- Untuk XLSX simpan rumus dan cache yang cocok. Uji sebelum dan sesudah kalkulasi ulang, dengan tautan dinonaktifkan. Dua buku contoh memiliki 50 dan 51 lembar. Pada 101 lembar tidak ditemukan sel bertipe galat atau teks #REF! dalam formula yang dipindai. Ini tidak membuktikan cache atau semua dependensi benar.
- Saat memilih subset, pertahankan dependensi atau buat salinan nilai final yang diberi label. Samakan rekap, nominal, tanggal, identitas, revisi dan status draf dengan PDF. Hasil dengan formula dan hasil nilai tetap adalah pilihan berbeda.
- Studio menolak proyek kosong. Temuan dapat memerlukan persetujuan draf XLSX atau PDF ringkas. PDF AHSP memerlukan analisis terkait. Cetak jilid dan PDF AHSP bermasalah ditahan. Periksa kesetaraan jalur perintah terpisah. Bersih secara mesin belum berarti disahkan pemeriksa.
- Cetak jilid mempunyai 40 nama calon lembar di book.rs. Gambar ukur memerlukan geometri sesuai, BBS memerlukan besi, dan kontrol perubahan memerlukan delta. Periksa prasyarat, margin, judul berulang, potong baris, nomor halaman dan total. Uji printer fisik terpisah.
- Toleransi perbandingan teknis awal total tidak dibulatkan di tujuh contoh ialah di bawah Rp0,01. Ini bukan izin selisih dokumen kontrak. Pada presisi keluaran yang ditetapkan, nilai final wajib identik.

---

[Sebelumnya](07-Interaksi.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](09-BIM.md)

