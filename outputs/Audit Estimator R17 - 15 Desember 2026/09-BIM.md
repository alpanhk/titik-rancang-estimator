# 09  Integrasi BIM dan Revit

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Batas kemampuan saat ini

R17 bekerja dengan salinan data pengukuran dari konektor. Tampilan geometri memerlukan sumber eksternal dengan identitas sesi yang sesuai. TRE3 tidak menjadi pengganti berkas RVT. Menutup viewer tidak boleh menghapus kuantitas atau mewajibkan koneksi untuk pekerjaan manual.

![Penelusuran model pada sesi yang sesuai dalam arsip R17](Bukti/cocok-viewer.png)

**Pemisahan penting.** Ada tampilan daftar kuantitas dan material yang disusun dari data sumber dalam aplikasi. Bukti tersebut belum memastikan seluruh definisi Schedule/Quantities atau Material Takeoff asli Revit, termasuk parameter terhitung, filter, urutan, penggabungan dan subtotal, diimpor identik. Pengguna perlu dapat memilih metode per pekerjaan. Setiap jalur harus diberi nama sesuai kemampuan yang benar-benar tersedia.

## Sumber dan hasil yang harus dapat dibedakan

| Pilihan per pekerjaan | Data minimum | Kondisi yang menahan penerapan |
| --- | --- | --- |
| Schedule/Quantities asli | Dokumen, view atau jadwal, field, filter, fase, unit, status itemisasi dan ID bila tersedia | Baris gabungan tanpa kunci anggota harus diberi status agregat. Jangan mengarang jejak elemen. |
| Daftar elemen dari konektor | Model, instance tautan, UID, kategori, jenis, level, zona, metode dan waktu | Metode berbeda tidak otomatis dijumlahkan. Cek lingkup, duplikasi dan unit. |
| Material Takeoff asli | Jadwal, identitas bahan, jenis besaran, unit, sumber dan sifat agregat | Jangan menganggap luas cat, luas muka dan lapisan sebagai satu kuantitas. |
| Material hasil pembacaan | Elemen, bahan, luas atau volume bersih, ketebalan atau massa jenis bila diperlukan | Massa tanpa massa jenis terverifikasi tidak diganti nilai konstanta implisit. |
| Parameter terkonfigurasi | Nama, asal instance atau tipe, ID parameter bila tersedia, jenis besaran, konversi dan nilai mentah | Nilai kosong, teks tak terbaca dan unit tidak dikenal harus terlihat. Jangan otomatis mengalikan parameter tipe. |
| Rincian manual atau gabungan | Lokasi, rumus, metode, elemen yang sudah masuk, pengurang dan alasan | Cegah penambahan ulang area yang sudah ditautkan. Koreksi selalu menampilkan nilai asal. |

## Kontrak identitas dan pemetaan

1. **Lingkup.** Dokumen aktif, sumber host atau link, seluruh proyek, tampilan, pilihan, fase, opsi desain, kategori, filter, parameter zona dan waktu. Catat versi konektor serta penanda snapshot.
2. **Objek.** Bedakan identitas model, instance tautan langsung, UID elemen dan bila relevan material. ElementId berfungsi untuk tampilan dan penelusuran lokal. Jangan mengandalkan angka ID tunggal lintas dokumen.
3. **Pembacaan.** Tambahkan metode, unit, nilai mentah, angka proyek, pembulatan tampilan dan penanda kelengkapan. Satu elemen dapat mempunyai beberapa alternatif pengukuran.
4. **Kelompok.** Simpan kriteria pengelompokan, daftar anggota dan subset yang benar-benar dipilih. Perubahan satu anggota tidak boleh membuat semua item baru. Jika identitas grup berubah, bandingkan keanggotaan dahulu.
5. **Tujuan.** Kunci pekerjaan internal, kode WBS, unit, analisis, aturan, sumber manual dan koreksi. Status belum dipetakan berarti tetap dapat ditinjau, tidak otomatis dibuang.
6. **Bukti.** Catat keputusan pengguna, sebelum dan sesudah, konflik, anggota yang dilewati, versi proyek dan waktu. Simpan geometri sesi secara terpisah dari data resmi.

## Data yang dapat terlewat

Menurut README konektor, model yang dihubungkan bertingkat tidak ditelusuri. Parts, induk dinding bertumpuk dan anak keluarga bersarang dapat dilewati. Filter opsional menggunakan satu pasangan nama dan nilai persis. TR_Exclude dapat mengeluarkan elemen dari pengukuran baru. TR_Zone didahulukan atas Zona atau Zone. Seluruh proyek dapat mencakup beberapa fase dan opsi. Tampilkan cakupan beserta alasan pengecualian. Satuan yang didukung harus dinilai per kategori.

| Kasus | Perilaku yang diinginkan | Bukti penerimaan |
| --- | --- | --- |
| Dinding | Pisahkan muka interior, eksterior, lapisan dan cat. Jika luas muka sudah bersih jangan kurangi bukaan lagi. | Bandingkan satu dinding dengan bukaan terhadap angka sumber. |
| Pelat dan lantai | Bedakan luas lantai, volume badan dan material finishing. | NSMTS 16,7064 m² tetap berupa luas ketika dibuka ulang. Harga nol ditandai. |
| Beton dan bekisting | Metode sisi dan soffit ditampilkan terpisah. Bedakan kontak cetakan dari volume. | Uji setiap metode pada contoh terukur dan sumber bertumpuk. |
| MEP | Bedakan panjang, titik, unit alat dan material. Hindari jumlah fitting sebagai panjang. | Uji perubahan jenis atau diameter yang memindahkan kelompok. |
| Tulangan | Bandingkan jumlah, panjang total, volume serta BBS. Periksa sumber lama. | Ubah satu mark di salinan, cocokkan kuantitas dan selisih massa. |
| Dua link serupa | Satu objek berulang di dua penempatan bisa sah dua kali. | UID sama dan link berbeda terpisah. Pembacaan ulang link sama tidak menggandakan. |
| Fase dan opsi | Tunjukkan elemen existing, baru dan dibongkar sesuai lingkup yang dipilih. | Bandingkan tampilan terbatas dan seluruh proyek. Laporkan perbedaan. |
| Rincian antarpekerjaan | Satu muka boleh mendukung pekerjaan plester dan cat yang berbeda. | Periksa duplikasi per lingkup pekerjaan. Jangan menghapus pemakaian sah secara global. |

## Penelusuran dua arah dan sinkronisasi

- Dari satu pekerjaan berisi empat elemen, tampilkan empat anggota, satuan, jumlah, sumber dan filter. Sorot kelompok lengkap bila perintah menyebut kelompok. Memilih satu anggota hanya untuk inspeksi tidak mengubah kumpulan untuk RAB.
- Dari Revit, cocokkan identitas, penanda waktu data dan objek. Jika cocok ke beberapa pekerjaan, tampilkan semua pilihan disertai lingkup. Jika tidak cocok, pertahankan pilihan aktif dan beri alasan.
- Saat data baru tiba, kelompokkan tetap, baru, berubah, hilang, berubah unit, tautan tidak termuat dan ambigu. Tampilkan selisih nilai setiap baris, dampak total sesuai tarif, koreksi manual dan jadwal terdampak.
- Pilih sebagian, pratinjau ulang dan pastikan model serta revisi proyek masih sama. Tanpa kepastian, batalkan penerapan dan tawarkan muat ulang. Jangan menghapus sumber hanya karena konektor sedang tidak tersedia.
- Sesudah terapkan, tampilkan berapa ditautkan, dilewati, konflik dan belum berharga. Buka kembali untuk memeriksa persistensi. Ulangi sinkronisasi tanpa perubahan dan pastikan tidak ada item atau revisi bisnis palsu.

## Batas baca dan tulis

Pengambilan data dirancang untuk membaca. Perintah pengikatan parameter 5D dan pengisian bidang tertentu dapat menulis ke model. Jangan menyatukan tombol keduanya. Sebelum tulis, tampilkan model, cakupan, bidang, objek yang akan berubah dan nilai lama. Pengguna perlu memberi persetujuan tindakan khusus. Seusai proses, bedakan transaksi Revit berhasil, dokumen termodifikasi dan RVT benar-benar disimpan. Tidak ada operasi tulis model yang dilakukan dalam audit ini.

## Uji yang masih harus dilakukan

Gunakan salinan RVT dan TRE3 terisolasi sesudah izin. Rekam versi kedua komponen. Bandingkan tabel sumber dan agregat per satuan sebelum menyimpulkan. Uji dokumen berganti, penanda tidak ada, sesi lama, Save As, restart, tautan hilang, kelompok empat anggota, subset dua anggota, geometri tanpa edge, baca sebagian, ketidakcocokan unit dan pemulihan. Bukti minimum mencakup identitas tersamarkan, daftar anggota, nilai sebelum dan sesudah, status modifikasi RVT dan hasil buka ulang.

**Rujukan.** revit/README.md, ModelScan.cs, Session.cs, Exchange.cs, Setup5D.cs, BarData.cs dan MeasureData.cs. Di Studio periksa RevitSchedule, revitQuantities, ModelRows, RabSync, RuleDesk, QuickTakeoff dan src-tauri/src/bim.rs. Di mesin periksa bridge, quick, mapping, measure, overlap dan steel.

## Panel yang berada di dalam Revit

Pemeriksaan statis EstimatorPane.xaml menemukan tiga pilihan lingkup, Sertakan tautan, Sinkron otomatis, Ambil volume, Sinkron sekarang, Kirim ke RAB, Panduan elemen terpilih, pratinjau sumber, Cari, indikator Data lama, Tunjukkan, Buka estimator dan Batalkan pembacaan. Periksa setiap tindakan pada model yang berbeda dari contoh manual.

| Keputusan pengguna | Hal yang harus dinyatakan | Keadaan gagal |
| --- | --- | --- |
| Pilih lingkup lalu ubah seleksi | Nyatakan saat lingkup dikunci. Tampilkan jumlah saat pengambilan terakhir dan saat ini. | Jangan menganggap seleksi baru sudah masuk ke pengukuran lama. |
| Aktifkan sinkron otomatis | Jelaskan apakah hanya memperbarui data sumber dan kapan RAB berubah. | Jika terputus, matikan kesan sinkron sukses. Jangan mengubah kontrak secara diam-diam. |
| Kirim ke RAB | Tampilkan model, lingkup, metode dan proyek target sebelum menerima. | Jika hanya ada data lama, minta pembacaan ulang. |
| Batalkan pembacaan | Bedakan proses masih berjalan, permintaan batal dan pembatalan selesai. | Hasil sebagian tidak menggantikan sumber lengkap terakhir. |
| Buka estimator | Tampilkan versi dan status berpindah aplikasi. Jaga ruang lingkup model asal. | Bila program pendamping hilang, arahkan ke pemeriksaan instalasi tanpa mengubah model. |

---

[Sebelumnya](08-Aturan-Bisnis.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](10-Integritas.md)

