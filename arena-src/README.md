# Titik Rancang Estimator · ruang kerja dan add-in v2

Ruang kerja pendamping Next.js App Router / Drizzle PostgreSQL, dan **add-in Revit native terpisah** C# .NET 10 / WPF / SQLite. Add-in tidak memerlukan browser, server, atau Excel. `/` membuka contoh Gedung Kantor Nusantara yang ditandai simulasi; contoh penerimaan dua minggu tetap terpisah.

## Unduhan dan lokasi
- `/addin` — petunjuk serta unduhan Release Windows x64, sumber, .tre, template dan hasil cetak.
- `/api/addin/package` — paket biner. `/api/addin/package?jenis=sumber` — paket sumber.
- `revit-addin/Release/TitikRancang.Estimator.dll`, `revit-addin/TitikRancang.Estimator.sln`, `revit-addin/installer/`.
- `public/unduh/` — ZIP biner/sumber, SHA-256, proyek contoh, dokumen, CSV impor HSD.
- `revit-addin/README.md`, `docs/PANDUAN-INSTALASI.md`, `docs/BUKTI-UJI.md`, `DEPENDENSI.md`, dan `docs/bukti/` — dokumentasi dan pemeriksaan asli.

## Demo
**Native:** ekstrak ZIP Release, periksa paket, tutup Revit, jalankan Install.cmd. Buka tab Titik Rancang → Ruang kerja → Proyek contoh. Perintah Model uji membuat RVT terpisah pada host Windows dan menghasilkan log setelah pemeriksaan geometri aktual. Tidak ada model pengguna yang diubah.

**Web:** buka Ringkasan proyek → Volume & pemetaan → klik angka volume untuk bukti. Tambahkan item atau rincian; ubah HSD/AHSP, tinjau RAB, kelola jadwal/alokasi, tetapkan baseline dan masukkan progres. Pusat dokumen menyimpan snapshot sebelum mengunduh paket; versi penawaran hanya memuat BOQ. Arsip fisik PDF/XLSX/DOCX web dibuat lokal saat pertama kali diunduh, kemudian disimpan pada `data/keluaran/Proyek-*/Paket-*/dokumen.zip`. Paket tanpa harga tidak memakai revision payload internal.

## Menjalankan web
1. PostgreSQL tersedia dan `DATABASE_URL` dikonfigurasi pada `.env`.
2. Pasang dependensi (`npm ci`), terapkan skema `npx drizzle-kit push`, siapkan browser cetak lokal (`npx playwright install --with-deps chromium`). Browser ini **khusus ekspor PDF aplikasi web**, bukan dependensi add-in.
3. Jalankan `npx next typegen`, `npm exec tsc -- --noEmit --pretty false`, `npm run build`. Lingkungan pratinjau menggunakan runtime terkelola dan `/api/health`.
4. Halaman integrasi memakai hasil build Release yang sudah dikemas; tidak mencoba memanggil API Revit dari server.

## Menjalankan pengujian
- `dotnet test revit-addin/tests/TitikRancang.Estimator.Tests -c Release`: aritmetika dan integrasi SQLite/ekspor native, tanpa Revit. Tetapkan TR_EXAMPLES/TR_STRESS untuk menyimpan fixture.
- `python3 tools/verify_exports.py`: buka ulang spreadsheet dengan OpenPyXL, hitung ulang total dari sel kuantitas × HSP; periksa PDF dengan PyMuPDF, batas teks, jumlah halaman, dan ketiadaan data biaya pada BOQ.
- `npx tsx tools/regresi-web.ts`: transaksi proyek sementara, isolasi, stale writer, snapshot, BOQ, progres, serta ekspor web.
- `/api/uji-penerimaan`: 21 pemeriksaan angka dengan proyek sementara yang dibersihkan sesudahnya.
- `node tools/ui-smoke.mjs`: uji interaksi browser, pencarian, navigasi, unduhan, dan tata letak ponsel (TR_URL menunjuk server yang sedang diuji).

## Batas yang masih perlu uji host
Pemuatan Ribbon/WPF, installer PowerShell, siklus DocumentChanged nyata, selector/zoom link, serta printer fisik memerlukan Windows + Revit 2027. Nilai 28/34 m² pada pengujian Linux merupakan data pembanding, bukan bukti pembacaan RVT. Semua pernyataan hasil dibatasi pada tahap yang benar-benar dijalankan. Jangan memakai proyek simulasi sebagai HPS resmi.
