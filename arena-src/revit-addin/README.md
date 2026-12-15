# Titik Rancang Estimator 2.0

**Add-in native Revit 2027, Windows x64, .NET 10, WPF/MVVM.** Data proyek disimpan lokal di SQLite. Add-in tidak memerlukan situs web, PostgreSQL, Excel, Dynamo, atau pyRevit. Situs pendamping adalah aplikasi terpisah, bukan pengganti pengujian Revit.

## Apa yang diserahkan
- `Release/`: DLL Release dan dependensi runtime win-x64. Tidak ada RevitAPI.dll atau RevitAPIUI.dll.
- `TitikRancang.Estimator.addin`, `Install.cmd`, `Uninstall.cmd`, `installer/`: pemasangan per pengguna.
- `TitikRancang.Estimator.sln`, `src/`, `tests/`: solusi dan kode sumber dalam paket Sumber.
- `contoh/Contoh-penerimaan.tre`: proyek simulasi siap buka. `contoh/dokumen/`: tiga buku PDF, XLSX berformula dan grafik, DOCX opname, indeks checksum, serta paket BOQ terpisah.
- `docs/bukti/`: hasil uji, tangkapan layar web, dan sampel render PDF. Tangkapan layar ini **bukan** tangkapan layar Revit.
- `DEPENDENSI.md` dan `lisensi/`: versi dan informasi lisensi. `sha256-release.json` memeriksa integritas payload, bukan tanda tangan penerbit.

## Instalasi singkat
1. Gunakan Revit 2027 Windows x64. Untuk paket Release, SDK tidak dibutuhkan di komputer pengguna.
2. Ekstrak **seluruh ZIP**, periksa sumber/asal paket, dan ikuti kebijakan penandatanganan add-in kantor. Paket belum ditandatangani Authenticode. Bila kebijakan organisasi melarang skrip tidak bertanda tangan, minta administrator meninjau dan menandatangani skrip; jangan menonaktifkan kebijakan organisasi.
3. Tutup Revit sendiri. Jalankan `Install.cmd`, atau jalankan `installer/install.ps1` dari PowerShell. Untuk lokasi host khusus, berikan `-RevitDir`.
4. Installer memeriksa API mayor 27, checksum setiap berkas, serta dependensi. DLL ditempatkan pada folder versi baru di `%LOCALAPPDATA%/TitikRancang/Estimator/2027/`. Manifest per pengguna pada `%APPDATA%/Autodesk/Revit/Addins/2027/` ditulis secara atomik. DLL Autodesk tidak disalin.
5. Buka Revit → **Titik Rancang → Ruang kerja**. Jika tidak muncul, periksa pesan add-in saat startup, Add-ins Manager, jalur Assembly pada manifest, dan journal Revit.
6. Copot dengan `Uninstall.cmd` ketika Revit tertutup. Proyek, RVT, cadangan, dan hasil cetak tidak dihapus.

## Coba alur tanpa mengubah model
Buka `contoh/Contoh-penerimaan.tre` atau pilih **Proyek contoh** untuk membuat salinan baru. Lihat RAB Rp2.250.000, harga cat dan pekerja di tab Harga, baseline 2 minggu dan opname minggu 1. Pada Dokumen, ubah panjang dinding simulasi menjadi 12 m → Rp2.550.000. Ubah HSD cat menjadi Rp160.000/liter → Rp2.730.000. Baseline tetap Rp2.250.000. Ekspor paket draf lalu buka PDF/XLSX/DOCX secara independen.

## Coba alur dari Revit nyata
**Titik Rancang → Model uji** meminta izin dan tujuan, kemudian membuat **dokumen baru** berisi dinding 10 × 3 m dan bukaan 1 × 2 m. Perintah membaca `HostObjectUtils.GetSideFaces(Interior)` dan `Face.Area`, membandingkannya dengan pembanding analitis, menguji panjang 12 m pada transaction group lalu memulihkannya, menyimpan RVT 10 m, `.tre`, tiga buku, serta `hasil-uji-host.json` bila lulus. Model aktif pengguna tidak diubah atau ditutup. Berkas RVT jadi tidak dapat dibuat di Linux: perintah pembuat ini disediakan untuk dijalankan pada host.

Untuk proyek pekerjaan sendiri: **Proyek baru** → tentukan identitas dan berkas `.tre` → pilih **Lingkup** (dinding host, dinding host + link, atau dinding terpilih) → **Ambil volume** → pilih elemen → **Item dari elemen**. Hubungkan analisis dengan satuan sama atau harga penawaran yang jelas. Buat **Item manual**, **Rincian manual**, pengurangan bertanda negatif, pengganti beralasan, atau **Urungkan rincian**. **Sorot sumber** memilih dan memperlihatkan elemen host, atau elemen di dalam instance link terkait (zoom memakai transformasi instance).

- **Harga dan AHSP**: tambah/ubah HSD, impor CSV/XLSX (lembar pertama, maksimal 10.000 baris), pilih nomor kolom, tinjau perbedaan, centang baris yang disetujui. Kode ganda, sumber kosong, harga tidak valid, dan konflik satuan tidak diterapkan. Koefisien per satuan hasil disimpan sebagai decimal.
- **Alokasi minggu**: pilih item, masukkan target dengan `;` sebagai pemisah dan `,` sebagai desimal. Jumlah harus sama dengan volume dipakai saat **Tetapkan baseline**. Bobot dihitung dari nilai acuan. Baseline lama dapat dipilih di daftar.
- **Opname periode**: narasumber bukti dan pemeriksa wajib, tidak boleh melebihi acuan atau mencatat dua kali minggu yang sama. Setiap opname terikat satu baseline. Progres tidak berasal dari perubahan desain.
- **Profil perhitungan biaya**: isi persentase berdasarkan acuan kontrak. Komponen yang dinyatakan sudah termasuk HSP tidak boleh dikenakan lagi. RAB final diperlihatkan pada rekap, sedangkan dasar bobot tetap biaya fisik.
- **Dokumen**: pratinjau PDF membuka pembaca PDF lokal (tidak mencetak otomatis); ekspor menghasilkan paket DRAF pada direktori unik per revisi. PDF diproduksi langsung oleh PDFsharp, bukan HTML. Excel tidak perlu terpasang. BOQ membangun workbook dan PDF baru dari kuantitas tanpa harga.

## Keamanan dan persistensi
Pemetaan memakai identitas item tetap dan kunci `UniqueId instance link :: UniqueId elemen`. Lingkup tetap walau tampilan berubah. `DocumentChanged` menandai perubahan, `Idling` menggabungkan perubahan beruntun; pembacaan aktual hanya dilakukan dalam konteks API yang sah. Pembacaan penuh mengganti snapshot elemen, bukan menambahkan kontribusi. Link tidak termuat mempertahankan nilai lama bertanda. Model lain/Save As tidak otomatis ditautkan. Buat proyek baru atau pertahankan model asli.

Satu sesi memperoleh kunci file eksklusif sampai **Tutup proyek**, pindah proyek, atau keluar Revit. Transaksi SQLite menyimpan data kerja dan riwayat JSON berversi; validasi gagal tidak mengubah data lama. Cadangan menggunakan SQLite BackupDatabase. Pemulihan: buka berkas cadangan sebagai proyek; tidak menimpa sumber. Format v2 menolak format yang tidak dikenal dan tidak mereset proyek lama. Eksportir menerima salinan data murni, bukan objek API Revit. Penerbitan beralih dari direktori sementara ke direktori final setelah sukses.

## Build dari sumber
Periksa `dotnet --list-sdks`, versi FileVersionInfo dan assembly RevitAPI di folder instalasi. Gunakan SDK .NET 10, referensi lokal `RevitApiDir` dan `Private=false`. Contoh:

    dotnet build src/TitikRancang.Estimator -c Release -p:RevitApiDir="C:\Program Files\Autodesk\Revit 2027"
    dotnet publish src/TitikRancang.Estimator -c Release -p:RevitApiDir="C:\Program Files\Autodesk\Revit 2027" -o Release
    dotnet test tests/TitikRancang.Estimator.Tests -c Release

Untuk merakit paket sesudah build, jalankan `tools/package.py` di root workspace dengan `TR_RELEASE` mengarah ke hasil publish dan `TR_EXAMPLES` mengarah ke folder hasil uji ekspor. Jangan pernah menyalin atau membundel DLL Autodesk.

## Status dan batas rilis
**Berhasil dikompilasi:** Release win-x64 dengan .NET SDK 10.0.100 dan reference assembly API 2027.0.0 lokal sementara dari paket NuGet Nice3point.Revit.Api. Referensi diperiksa terhadap XML API versi yang sama. **Berhasil diuji:** logika native, SQLite, rollback, kunci sesi, cadangan, ekspor file, dan skenario numerik. **Belum dibuktikan:** pemuatan/klik Ribbon, perilaku WPF Windows, sinkronisasi perubahan Revit nyata, dan printer fisik. `Model uji` menyediakan pemeriksaan host, bukan klaim hasil yang belum dijalankan.

Rilis native difokuskan pada dinding interior dengan bukaan, item manual, dan alur estimasi sampai cetak. Belum meliputi semua kategori MEP/struktur, aturan material majemuk, CPM/Gantt harian native, impor lampiran foto dalam .tre, seluruh 35 jenis dokumen di WPF, migrasi otomatis berkas v1, penandatanganan final, atau otomatisasi HPS. Tiga buku native adalah estimasi & backup, jadwal & Kurva S, dan progres/opname. Pusat dokumen web menyediakan katalog lebih luas dengan formulir yang ditandai perlu diisi.
