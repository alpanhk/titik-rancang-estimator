# Estimator NEXT R2 · Mulai di sini

**Cabang kerja** `codex/next-r2-master-harga` · [Ambil tugas P0](TUGAS.md) · [Kontrak dan data sintetis](KONTRAK.md) · [Form penyerahan](SERAH-TERIMA.md)

Tujuannya agar estimator dapat mengetik atau menempel pekerjaan, melihat harga yang dapat ditelusuri, menyelesaikan pengecualian sekali dan membuka ulang RAB dengan hasil sama. Pustaka dapat dipasang terpisah. Input manual harus berfungsi di komputer offline tanpa Revit.

**Status** · Cabang ini membawa sumber L110 yang disaring di atas `cc16ed4`, data uji buatan dan paket persiapan pengembangan. Master baru dan pemetaan R2 belum diimplementasikan. Belum ada rilis produk baru. Branch ini tidak memuat ZIP Arena, database nasional, daftar harga asli atau berkas pelanggan dalam perubahan R2.

## Mulai dari clone bersih

Gunakan Git, Node 22.13+ atau 24/26 dengan npm dan Rust stable yang mendukung edisi 2024. Untuk shell gunakan Windows, MSVC Build Tools, Windows SDK dan WebView2. Instalasi awal dependensi memerlukan jaringan atau cache yang sudah terisi.

```powershell
git clone --branch codex/next-r2-master-harga --single-branch https://github.com/alpanhk/titik-rancang-estimator.git estimator-r2
cd estimator-r2
git switch -c r2/p01-master
cd next
npm ci --no-audit --no-fund
npm run test:r2
npm run dev
```

Gunakan URL lokal yang dicetak Next.js. Hentikan dev server sebelum pemeriksaan akhir. Komponen browser menguji alur UI, sedangkan jalur desktop memerlukan Tauri. Untuk uji cepat dari `next/`, jalankan `node tests/run-report-group.mjs tests/r2/pilot.test.ts`.

### Pemeriksaan sebelum mengirim perubahan

Dari akar repo setelah npm ci di folder next, jalankan setiap perintah berikut dan berhenti jika ada yang gagal.

```powershell
npm --prefix next run check:r2
npm --prefix next run bundle:r2
cargo test --locked --manifest-path studio/next_compute/Cargo.toml
```

`check:r2` menjalankan TypeScript, lint, tes domain, kontrak N2, pilot sintetis, paritas N3, pemasangan modul, jalur Excel dan cetak. Tes pilot awal hanya menguji perilaku hitung yang sudah tersedia. Tambahkan tes master dan resolver di P0.1 dan P0.2.

### Pemeriksaan Windows tambahan

```powershell
cargo test --locked --manifest-path studio/next_migrate_copy/Cargo.toml
cargo test --locked --manifest-path studio/next_xlsx/Cargo.toml
cargo test --locked --manifest-path studio/src-tauri/Cargo.toml
cargo build --release --locked -j 1 --manifest-path studio/src-tauri/Cargo.toml
```

Bangun `bundle:r2` sebelum tes atau build shell. Gunakan lokasi output yang terpisah dari instalasi aktif. Untuk perubahan migrasi, BIM atau kontrol, jalankan juga `node tests/run-n4-tests.mjs`, `node tests/run-n5-tests.mjs` atau `node tests/run-n6-tests.mjs` di folder next sesuai cakupan.

## Batas dan urutan

- **Kerjakan sekarang** · P0.1 → P0.2 → P0.3 → P0.4. Mulai dengan tiga pekerjaan sintetis dan dua kondisi wilayah. Evaluasi sebuah alur sampai tuntas sebelum menambah modul.
- **Disiapkan saja** · P1 dan P2. Ambil dari antrean sesudah P0 stabil atau bila diminta pemilik.
- **Arah PR** · gunakan cabang tugas `r2/...` dan targetkan `codex/next-r2-master-harga`. Perubahan kecil, bukti tes dan data sintetis saja. Periksa basis PR sebelum mengirim agar tidak tertuju langsung ke main.

## Catatan portabilitas L110

Sumber R17 yang dipakai L110 cocok dengan 43 berkas di akar repo setelah normalisasi akhir baris. Tiga referensi dependensi Cargo diarahkan ke akar untuk mencegah salinan ganda. Bundel JS awal yang direproduksi di Windows memiliki SHA-256 `170af4a699697a5115dec5df89d244c6b1e726767b66ff92780cf739619fba3b`. CSS hasil pemindaian Tailwind dapat berbeda menurut isi checkout. Hash ini hanya untuk membandingkan titik awal, bukan syarat agar kode baru tidak berubah.

**QA yang masih terbuka** · Klaim keberhasilan dialog ekspor laporan non-RAB perlu diuji pada Windows asli. Tombol harus membuka pemilih lokasi, penulisan benar-benar terjadi, batal tidak menulis dan kegagalan tidak menampilkan sukses. Perbaikan eksperimen di luar sumber L110 belum digabungkan.
