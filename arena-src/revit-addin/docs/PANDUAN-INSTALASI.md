# Instalasi dan verifikasi

1. Unduh paket **Release Windows x64** dari halaman Integrasi Revit. Ekstrak semua berkas, bukan hanya DLL. Informasi versi dan dependensi terdapat pada README serta DEPENDENSI.md.
2. Pastikan Autodesk Revit 2027 terpasang. Tutup Revit tanpa mengabaikan penyimpanan yang diminta Revit. Installer tidak menutup dokumen.
3. Periksa checksum dan skrip. Jalankan `Install.cmd` / `installer/install.ps1`. Tidak memerlukan administrator. Bila instalasi tidak standar, gunakan parameter `-RevitDir`.
4. Folder program: `%LOCALAPPDATA%/TitikRancang/Estimator/2027/2.0.0-*`. Manifest: `%APPDATA%/Autodesk/Revit/Addins/2027/TitikRancang.Estimator.addin`. Installer menyimpan manifest lama sebagai `.previous` ketika memperbarui.
5. Buka Revit → Titik Rancang → Ruang kerja. Mulai dengan **Proyek contoh**. Untuk menguji pengukuran sebenarnya, pilih **Model uji** dan folder tujuan. Jangan menggunakan model produksi pada verifikasi awal.
6. Bila gagal: periksa pesan Revit, lokasi instalasi, versi API, checksum, e_sqlite3.dll, kebijakan add-in kantor, dan journal. Jangan mengambil RevitAPI.dll dari mesin lain ke folder add-in. Instalasi dan pemuatan belum dibuktikan pada host Windows di sandbox ini.
7. Tutup Revit lalu jalankan `Uninstall.cmd` untuk mencopot. Data pengguna tidak dihapus.

## Rujukan teknis
- .NET 10: https://help.autodesk.com/cloudhelp/2027/ENU/Revit-WhatsNew/files/GUID-8D7A4715-EAF8-4BD1-BE78-061F900D0BCE.htm
- Integrasi: https://help.autodesk.com/cloudhelp/2027/ENU/Revit-API/files/Revit_API_Developers_Guide/Introduction/Add_In_Integration/Revit_API_Revit_API_Developers_Guide_Introduction_Add_In_Integration_Overview_html.html
- Panel: https://help.autodesk.com/cloudhelp/2027/ENU/Revit-API/files/Revit_API_Developers_Guide/Advanced_Topics/Revit_API_Revit_API_Developers_Guide_Advanced_Topics_Dockable_Dialog_Panes_html.html

## Batas peraturan
SE DJBK 47/SE/Dk/2026 memuat batang tubuh serta Lampiran I–VII (pengumpulan harga pokok, acuan AHSP, SMKK, SDA, Bina Marga, Cipta Karya, usulan AHSP). Halaman publikasi tersedia di https://binakonstruksi.pu.go.id/produk/produk-hukum/surat-edaran-direktur-jenderal-bina-konstruksi-nomor-47-se-dk-2026/. Keberadaan halaman tidak memverifikasi penerapan pada kontrak tertentu. Status Permen PUPR 8/2023, peraturan pengganti, instrumen daerah serta acuan tarif proyek harus dikonfirmasi dari dokumen resmi. Tidak ada tarif resmi yang diisi otomatis.
