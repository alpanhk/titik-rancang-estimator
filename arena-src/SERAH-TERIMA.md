# Serah terima perbaikan Titik Rancang Estimator v2.0

## Hasil utama
Rilis ini mengganti paket sumber yang belum dibangun dengan **DLL Release Revit 2027 Windows x64** dan paket pemasangan per pengguna. Kerusakan namespace perintah, proyek baru yang tidak membuat berkas, tab kosong, penghitungan subtotal XLSX dua kali, pencampuran baseline, dan tautan arsip ke data kerja sudah diperbaiki pada alur yang dicakup.

**Unduhan:** `/addin` → Unduh paket Release. Lokasi: `public/unduh/TitikRancang-Estimator-2027-x64.zip`. Sumber: `public/unduh/TitikRancang-Estimator-Sumber.zip`. Proyek dan hasil cetak: `public/unduh/Contoh-penerimaan.tre` serta `public/unduh/Contoh-dokumen.zip`. Identitas SHA-256 ada di `public/unduh/SHA256.txt`.

## Jalankan demo
1. Ekstrak seluruh paket Release pada Windows dengan Revit 2027 terpasang. Periksa berkas dan kebijakan keamanan kantor; tutup Revit lalu jalankan Install.cmd.
2. Buka Revit → Titik Rancang → Ruang kerja → Proyek contoh. Alternatif: buka `.tre` yang disertakan.
3. Pilih item pengecatan untuk melihat kontributor 28 m² + 2 m². Periksa HSD dan AHSP Rp50.000/m², mobilisasi Rp750.000, RAB Rp2.250.000.
4. Pilih revisi panjang simulasi menjadi 12 m dan perbarui harga cat hingga Rp160.000/liter. Hasil akhir Rp2.730.000. Baseline Rp2.250.000 dan progres M1 tetap 60%.
5. Dokumen → Pratinjau atau Ekspor paket. Untuk penawaran pilih ekspor BOQ, bukan paket internal. Keluaran memakai salinan revisi dan tidak menimpa paket sebelumnya.
6. Untuk bukti Revit nyata, gunakan Model uji. Pemakai memilih lokasi baru; perintah hanya memodifikasi dokumen uji buatannya sendiri. Berkas `hasil-uji-host.json` hanya ditulis setelah pemeriksaan host berhasil. Ekspor tidak mencetak fisik tanpa tindakan pengguna.

## Bukti yang sudah dijalankan
| Kelompok | Bukti | Hasil |
|---|---|---|
| Build C# | `dotnet publish -c Release`, SDK 10.0.100, reference assembly Revit API 2027.0.0 | DLL Windows x64 di `revit-addin/Release/` |
| Native | `revit-addin/docs/bukti/estimator.trx` | 24/24 lulus |
| Angka uji web | GET `/api/uji-penerimaan` | 21/21 lulus |
| Transaksi dan arsip web | `tools/regresi-web.ts`, `docs/bukti/regresi-web.json` | 11 pemeriksaan lulus |
| Pemeriksaan file independen | `tools/verify_exports.py`, `docs/bukti/validasi-berkas.json` | PDF terbaca, total XLSX cocok, chart terhubung ke sel, BOQ tanpa harga |
| Uji panjang | PDF 500 item, distribusi 52 minggu, hitung ulang 500 kuantitas × HSP | Rp1.300.000.000; 62 halaman, tanpa halaman kosong atau teks di luar batas pada fixture |
| Browser | `tools/ui-smoke.mjs`, `docs/bukti/uji-antarmuka.json` | Interaksi dasbor, pencarian, bukti volume, unduhan, dan navigasi ponsel lulus |
| Integritas paket | SHA-256 setiap payload Release, pemeriksaan isi ZIP | Tidak berisi RevitAPI.dll/RevitAPIUI.dll |

Laporan bukti relatif `docs/bukti/` berada di dalam direktori `revit-addin/`. Tangkapan layar dasbor dan ponsel merupakan **pratinjau web**, bukan Revit. Sampel awal/tengah/akhir adalah render dari PDF asli.

## Batas kesimpulan
- **Dikompilasi:** ya. **Dimuat di Revit:** belum diuji. **RVT nyata → hasil cetak:** tersedia perintah uji tersendiri, tetapi belum dijalankan pada host Windows di lingkungan ini. Jangan menganggap fixture numerik sebagai bukti ekstraksi RVT.
- Pengukuran native dibatasi pada bidang interior dinding, pilihan elemen, dan penempatan link. Implementasi seluruh kategori bangunan, pustaka harga SQLite lintas proyek, pemetaan aturan majemuk, migrasi v1, serta pengendalian lapangan lengkap masih memerlukan pekerjaan.
- Penjadwalan native memprioritaskan alokasi mingguan dan baseline. CPM/Gantt ada pada pendamping web. Dokumen native inti tiga buku bukan seluruh katalog 35 jenis dokumen web.
- Proporsi pajak dan biaya tidak ditetapkan otomatis sebagai tarif resmi. Terbitan masih berupa draf untuk tinjauan, bukan HPS resmi atau tanda tangan persetujuan.
- Instalasi PowerShell, kompatibilitas bersama add-in kantor, DPI panel WPF, Undo/Redo/link aktual, dan printer fisik perlu verifikasi Windows/Revit sebelum penggunaan produksi.

## Pemeriksaan produksi akhir
Pembuatan arsip melalui server production diuji pada proyek sementara. Paket penawaran hanya memuat B1-06.pdf, B1-06.xlsx dan indeks.json; PDF dan XLSX dibaca ulang tanpa nilai harga. Paket internal berisi PDF RAB dengan total Rp2.250.000, Kurva S PDF/XLSX dan formulir laporan PDF/DOCX. Dua unduhan per paket menghasilkan byte yang identik. Bukti: `revit-addin/docs/bukti/paket-produksi.json`.
