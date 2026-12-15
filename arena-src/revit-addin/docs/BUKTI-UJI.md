# Matriks bukti — rilis 2.0

| Fungsi | Bukti yang dijalankan | Status |
|---|---|---|
| Kompilasi add-in | dotnet publish, Release, win-x64; referensi API 2027.0.0 lokal | Lulus, DLL disertakan |
| Aritmetika volume dan AHSP | xUnit: 28 + 2 = 30 m², HSP Rp50.000, total Rp2.250.000 | Lulus (data simulasi) |
| Revisi sumber, harga, baseline | 34 + 2 = 36 m², Rp2.550.000 → Rp2.730.000; baseline Rp2.250.000 | Lulus |
| Bobot dan progres | Rencana 66,67%; aktual 60,00%; −6,67 pp; prestasi Rp1.350.000 | Lulus |
| Persistensi | 3 pembacaan, tulis, dispose, buka ulang SQLite; rincian manual tidak ganda | Lulus |
| Gagal transaksi | Kontribusi ganda ditolak; revisi dan jumlah tidak berubah | Lulus |
| Kunci sesi, cadangan | Sesi kedua gagal menulis; cadangan dibuka terpisah dari revisi baru | Lulus |
| Hapus/pulihkan, link, ganti total | Sumber snapshot dihapus dan dipulihkan, dua instance terpisah, link lama, override & reset | Lulus pada DTO; bukan Undo/Redo Revit |
| Isolasi progres | Progres baseline lama tidak menjadi realisasi baseline baru | Lulus |
| Manual tanpa model | 1 LS, bobot 100%, RAB Rp750.000 | Lulus |
| Ekspor native | 3 PDF, XLSX berformula dengan chart seri sel, DOCX kosong, indeks SHA-256 | Lulus pada file keluaran |
| BOQ terpisah | Hanya satu worksheet BOQ, tanpa formula biaya, tanpa sheet tersembunyi dan cache chart | Diperiksa independen |
| Dokumen panjang | 500 item × 52 m² × Rp50.000 = Rp1.300.000.000; distribusi 52 minggu; PDF 62 halaman | Diperiksa independen |
| UI web | Tangkapan layar desktop dan ponsel di `bukti/` | Bukan screenshot Revit |
| Profil biaya | Biaya umum dan pajak memakai dasar yang dinyatakan, komponen termasuk HSP tidak dikenakan ulang | Lulus |
| Pemuatan add-in, event Revit, installer Windows, cetak fisik | Tidak ada host Windows/Revit di lingkungan build | **Belum diuji pada host** |

Laporan mesin: `bukti/estimator.trx` (24 pengujian native). `bukti/validasi-berkas.json` mencatat pemeriksaan Python/OpenPyXL/PyMuPDF pada keluaran asli. Pengujian web dua minggu tersedia dari `/api/uji-penerimaan` (21 pemeriksaan pada proyek sementara, yang dibersihkan sesudah pengujian). Pengukuran 28 m² dalam pengujian terpisah dari Revit merupakan fixture; bukan hasil ekstraksi RVT nyata.

Perintah **Model uji** di Ribbon akan menghasilkan hasil-uji-host.json dengan versi Revit dan nilai bidang nyata bila skenario berjalan sampai selesai. Sebelum pemakaian produksi: jalankan di Windows, buka ulang RVT dan .tre, periksa Undo/Redo, link tidak termuat, pergantian dokumen dan tampilan WPF pada DPI layar kantor. Arsipkan journal, hasil uji dan PDF yang diperiksa.
