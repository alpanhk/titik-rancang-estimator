# 02  Kebutuhan produk dan batas lingkup

TITIK RANCANG STUDIO   /   ESTIMATOR R17   /   15 DESEMBER 2026

> Kajian dan usulan untuk ditinjau. Belum disetujui untuk implementasi. Dokumen 01 membedakan bukti, risiko dan usulan.

## Sasaran produk

Estimator harus dapat menghasilkan RAB yang dapat ditelusuri dari dokumen akhir sampai harga dan kuantitas asal. Titik awal untuk pekerjaan manual ialah lembar RAB. Seorang pengguna Revit dapat masuk melalui pemilihan kuantitas dan berakhir di lembar yang sama. Pekerjaan pengguna menjadi dasar navigasi.

**Ukuran keberhasilan utama** ialah pengguna baru dapat menyiapkan satu RAB kecil, memperbaiki kesalahan, menyimpan, membuka kembali dan menjelaskan total tanpa arahan operator. Kecepatan profesional diukur terpisah pada proyek besar. Target merupakan usulan awal, belum menjadi hasil pengujian atau persetujuan.

## Siapa yang dilayani

| Peran | Keputusan pengguna | Keluaran dan risiko |
| --- | --- | --- |
| Estimator baru | Bagaimana saya mulai dan mengisi harga? | RAB sederhana. Hindari proyek contoh dan volume bawaan. |
| Estimator berpengalaman | Bagaimana saya mengisi banyak baris? | Tempel, cari, perbaiki dan urung massal. Jaga kode, unit dan pemisah angka. |
| QS dan pemeriksa | Dari mana nilai ini berasal? | Jejak harga, volume, koreksi, perbandingan revisi dan bukti cetak. |
| Arsitek | Berapa dampak perubahan desain? | Selisih kuantitas dan biaya per pekerjaan dengan asumsi yang terlihat. |
| Pemodel BIM | Apa yang dipakai dari Revit? | Peta identitas, kelompok, parameter dan konflik. Mencegah transfer ambigu. |
| Kontraktor | Apa yang harus dipesan atau dikerjakan? | RAP, tenaga, bahan, alat, jadwal serta yang belum dapat diuraikan. |
| Manajer proyek | Berapa deviasi terhadap acuan? | Baseline, progres dan perubahan terpisah dari estimasi terkini. |
| Pemilik | Dokumen mana yang berlaku? | Rekap dengan versi, tanggal, lingkup, pengecualian dan status telaah. |

Peran adalah konteks kerja dan skenario uji. Belum ada keputusan untuk menambah akun, langganan, hak akses jaringan atau beberapa produk terpisah.

## Persyaratan yang dapat ditelusuri

| ID / temuan A | Tujuan | Kebutuhan | Bukti penerimaan |
| --- | --- | --- | --- |
| R01 · 01–05 | Masuk dan kembali | Mulai tanpa master dengan nama saja. Pilih sumber kemudian. Contoh berlabel, proyek rusak tidak diganti otomatis. | Pemula dapat membuka lembar kosong dan menyebut nama proyek serta status simpan. |
| R02 · 06–13 | Tabel utama | Satu ruang RAB yang stabil, kolom pilihan, pencarian lintas halaman dan total dengan lingkup eksplisit. | Kembali dari detail tanpa kehilangan sel atau menggandakan perintah. |
| R03 · 14–16 | Menyusun RAB | Bab independen, induk jelas, satu editor untuk semua pemicu, input eksplisit, urutan stabil. | Dua bab kosong dapat dibuka kembali. Nol dan kosong dibedakan. |
| R04 · 17–20 | Transaksi | Pisahkan isian, draf, revisi, terbitan dan baseline. Pastikan hasil akhir dikonfirmasi sebelum menutup. | Batal tidak menciptakan revisi. Gagal mempertahankan isian. |
| R05 · 21–26 | Harga | Sumber per periode dan satuan, analisis custom, lihat efek pembaruan dan asal komponen. | Kode unik dan penggunaan ditampilkan. Tarif proyek tidak ditambahkan dua kali. |
| R06 · 27–29 | Impor dan cakupan | Pilih pemetaan, tampilkan nilai diwarisi dan paket agregat, ukur cakupan penguraian. | Lampung tetap relevan sebagai RAB harga langsung dengan peringatan sumber. |
| R07 · 30–33, 57 | Laporan dan total | Rekonsiliasi Excel, PDF, cetak dan mesin. Kendalikan revisi, status draf serta pembulatan. | Hasil pembaca mandiri tidak memberi nilai nol semu pada baris penting. |
| R08 · 34–36 | Volume dan pembesian | Manual, segmen, koreksi, pembesian dan model memiliki asal, alasan dan pilihan yang dapat dibalik. | Tidak ada perubahan nominal tersembunyi ketika sumber diganti. |
| R09 · 37–42 | BIM opsional | Pilih per pekerjaan, lihat anggota kelompok dan perubahan sebelum sinkronisasi. Tindakan tulis model terpisah. | Model kedaluwarsa tidak mengubah RAB. Kelompok tetap dapat diolah sesudah impor. |
| R10 · 43–47 | Pelaksanaan | Pisahkan estimasi, baseline, opname, kebutuhan, pengadaan, biaya pelaksanaan dan kas. | Jumlah rencana, kemajuan dan biaya dapat direkonsiliasi per minggu. |
| R11 · 48–50 | Akses tabel | Navigasi keyboard, perintah kontekstual, tempel aman, kontras, zoom dan fokus lintas semua tabel. | Skenario dasar selesai tanpa mouse dan tanpa gulir halaman horizontal pada ukuran acuan. |
| R12 · 51–54 | Operasi lokal | Cegah penimpaan konflik. Pulihkan secara teruji. Ukur kinerja desktop secara terpisah dari CLI. | Salinan lama dapat dibuka dan diverifikasi. Tidak ada kehilangan angka atau sumber tanpa laporan. |
| R13 · 55–56 | Bahasa dan mutu | Setiap pesan memberi tindakan berikut. Pengujian teknis dan pengamatan pengguna menjadi bukti berbeda. | Setiap keputusan tercatat. Risiko kritis terbuka menghentikan penerimaan area terkait. |

## Batas lingkup dan urutan nilai

**Wajib sebelum alur utama diterima.** Identitas proyek, mulai kosong, struktur bab, input manual dan AHSP, satuan, perhitungan, urung, sumber, filter, status simpan, pemeriksaan dan ekspor. Kemampuan impor, BIM dan klasik yang sudah digunakan tidak boleh hilang.

**Keputusan desain yang perlu uji.** Tempat panel rincian, jumlah perintah tetap, F2, penyimpanan draf lokal, satuan bawaan mengikuti analisis yang dipilih eksplisit, perilaku saat ganti metode biaya. Uji sebelum menjadikan kebiasaan baru wajib.

**Perlu keputusan lingkup tambahan.** Kalkulator bergambar untuk tiap disiplin, rekomendasi regu, penjadwalan dependensi penuh, rekomendasi vendor, dukungan semua format Excel dan data nasional. Video CIVIL STUDIO membuktikan apa yang ditunjukkan, bukan mutu pustaka, hak penggunaan atau rumus di dalamnya. Prioritaskan kebutuhan yang teruji.

**Tidak diizinkan oleh audit ini.** Menulis kode produk, membuat prototipe interaktif, mengunduh database, membeli lisensi, mengubah profil, memperbarui plugin, menyentuh RVT produksi atau menerbitkan aplikasi.

## Persyaratan lintas fungsi

- **Ketepatan.** Angka di sel, pratinjau, rekap dan keluaran merujuk revisi dan aturan identik. Setiap perbedaan ditelusuri sebelum rilis. Gunakan sumber teridentifikasi, tanggal dan satuan.
- **Kendali.** Pengguna dapat membatalkan sebelum komit dan kembali sesudah komit dengan versi baru. Tindakan sensitif menyebut berkas dan objek.
- **Ketersediaan.** Fitur lokal utama bekerja tanpa internet dan tanpa Revit. Fitur yang membutuhkan aplikasi lain menyebut ketergantungan dan cara mengatasinya.
- **Kerahasiaan.** Tidak ada pengiriman data proyek otomatis. Log dukungan menyamarkan jalur, identitas, data harga dan ID model bila dibagikan.
- **Kinerja dan akses.** Uji data besar pada perangkat acuan. Bedakan waktu muat, input, hitung, gambar, simpan dan cetak. Lihat dokumen 11.
- **Kompatibilitas.** Pertahankan pembacaan TRE3 lama, nama sumber dan identitas elemen. Jangan melakukan konversi diam-diam. Uji pembukaan melalui aplikasi utama dan kompatibilitas.

## Kebijakan keberhasilan dan kegagalan

Suatu alur baru boleh dinilai berhasil bila hasilnya benar setelah dibuka ulang, dapat dijelaskan oleh pengguna, tidak kehilangan data, dan tidak membutuhkan jalur tersembunyi. Tugas yang selesai lewat bantuan fasilitator dihitung sebagai selesai dengan bantuan. Tugas yang diselesaikan menggunakan proyek salah dianggap gagal walaupun total cocok.

**Glosarium.** HSD ialah harga satu sumber daya. AHSP menjelaskan komponen per satuan keluaran. HSP ialah hasil analisis atau harga satuan yang digunakan. RAB menyajikan estimasi proyek. RAP memuat rencana biaya pelaksanaan. WBS mengelompokkan lingkup pekerjaan. OH berarti orang-hari. BBS ialah daftar bentuk, panjang dan jumlah pembesian. Baseline adalah salinan acuan yang dibekukan untuk perbandingan. Revisi berkas adalah versi penyimpanan teknis.

---

[Sebelumnya](01-Audit.md) · [Daftar dokumen](01-Audit.md) · [Berikutnya](03-Navigasi.md)

