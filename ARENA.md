# Panduan Arena melalui browser

[**Analisis tiga video untuk Arena**](outputs/analisis-video/README.md) · [Atlas PDF](outputs/analisis-video/Atlas.pdf) · 48 cuplikan CIVIL STUDIO, Open BIM Quantities dan Plexos Project.

Gunakan branch main. Untuk menganalisis Studio R17, buka kode pada akar repositori. Folder arena-src adalah aplikasi web pendamping versi terdahulu. Folder legacy menyimpan kode awal Titik Rancang Estimator.

## Alur peninjauan

1. Baca dokumen 01 dan 02 di bawah, lalu pilih alur pada dokumen 03–04. Cocokkan tampilan dengan bukti gambar.
2. Telusuri [shell](studio/main.tsx), [rute](studio/shellRoute.ts), [halaman](studio/Pages.tsx), [RAB](studio/RabWorkspace.tsx), [tabel](studio/RabGrid.tsx), [input](studio/RabInput.tsx), [master](studio/Master.tsx), [penyimpanan](studio/RabStorage.ts) dan [backend](studio/src-tauri/src/main.rs).
3. Pertahankan presisi harga, satuan, hierarki, revisi dan sumber kuantitas. Uji dengan data fiktif. Catat langkah, hasil harapan, hasil aktual, risiko dan bagian yang belum dapat diuji. Jangan menganggap dokumen usulan sebagai fitur yang sudah ada.
4. Untuk prototipe browser, gunakan adaptor tiruan untuk invoke Tauri, penyimpanan lokal terpisah dan data contoh. Tandai simulasi. Contoh uji manual 2,5 m² × Rp120.000 = Rp300.000 sebelum pajak. Aset [font](studio/public/fonts) dan [gambar](studio/public/images) tersedia di repositori.

## Pengembangan

Di terminal lingkungan pengembangan browser yang mendukung Node 26, jalankan dari akar:

~~~sh
cd qa-r17
node --import ./register.mjs --test uji-murni.mjs uji-pilihan-revit.mjs uji-preset-path.mjs
cd ../studio
npm ci
npm run build
~~~

Untuk desktop gunakan Rust MSVC, WebView2 dan C++ Build Tools Windows. Jalankan cargo build --locked --release di akar dan di studio/src-tauri sesudah build frontend. Revit memerlukan SDK .NET 10 dan API Autodesk Revit 2027 sendiri. Pengujian privat memerlukan seed CK dan Margorejo, snapshot BIM serta Excel referensi berizin. Jangan mengunggah data tersebut. Berkas audit publik mencakup hasil akhir, tanpa folder kerja _kerja.

Web pendamping menggunakan Node, PostgreSQL kosong khusus pengujian dan DATABASE_URL dari arena-src/.env.example. Jalankan npm ci, npx drizzle-kit push dan npm run dev dari arena-src. Kredensial lokal diganti variabel lingkungan. Ilustrasi memakai SVG Studio pengganti JPG yang tidak tersedia. Font DM Sans dipulihkan dan paket unduhan add-in dibangun ulang dari sumber v2. Hash historis pada dokumentasi terdahulu bisa berbeda. Lihat [daftar hash baru](arena-src/public/unduh/SHA256.txt).

## Audit R17
- [Bukti](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Bukti)
- [Lampiran](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Lampiran)
- [01-Audit.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/01-Audit.md)
- [02-PRD.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/02-PRD.md)
- [03-Navigasi.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/03-Navigasi.md)
- [04-Alur.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/04-Alur.md)
- [05-Sistem-Desain.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/05-Sistem-Desain.md)
- [06-Layar.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/06-Layar.md)
- [07-Interaksi.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/07-Interaksi.md)
- [08-Aturan-Bisnis.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/08-Aturan-Bisnis.md)
- [09-BIM.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/09-BIM.md)
- [10-Integritas.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/10-Integritas.md)
- [11-Pengujian.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/11-Pengujian.md)
- [12-Roadmap.md](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/12-Roadmap.md)
- [Audit-Estimator-R17.pdf](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Audit-Estimator-R17.pdf)
- [Paket-Audit-Estimator-R17.zip](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Paket-Audit-Estimator-R17.zip)

## Arena NEXT (sumber browser Next-Final)

- [docs/arena-next/README.md](docs/arena-next/README.md) — titik masuk, registry ZIP tahap terakhir, status, dan skenario validasi
- [docs/arena-next/PROMPT.md](docs/arena-next/PROMPT.md) — format prompt siap salin tiap tahap
- [next/BACA-DULU.md](next/BACA-DULU.md) — panduan demo offline; sumber di [next/src](next/src), bundle di [next/Demo-Next.html](next/Demo-Next.html)
