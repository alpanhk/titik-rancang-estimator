# Hasil tes checkpoint ee8006d

- Sebelum perubahan, P9 mentah 37/41. Sesudah: `node P9/run.mjs` **41/41** penerimaan (36 skenario asli penerimaan + 5 tambahan sejak basis; dua bukti historis terpisah). `--include-historical` **41/43**, dua kegagalan yang sengaja mendokumentasikan perilaku lama. Pada arsip `aac304f`, runner mode `--historical` pada berkas T2/T5 **2/2** dengan assertion asli.
- `npm run typecheck`, `npm run lint`, `npm run bundle:r2`, `npm run bundle:desktop` berhasil. `test:domain` 44/44; tes TS `tests/volumeP*` 212/212; Kendali 22/22 dan kontrak UI 1/1; N6 31/31; `p2-e-1` 4/4. Suite tumpang tindih, jangan dijumlahkan.
- Chromium Linux, IPC sintetis, `EDGE_PATH=<exe> node tests/run-report-group.mjs tests/r2/qa-e2e.test.ts`: 20/21 cek. X15 gagal; PyMuPDF satu halaman menemukan 790.000,00 **dan Navigator**. Verifikator angka salah negatif, kebocoran tampilan nyata. Axe setelah patch: 3 aturan/11 kemunculan. Reload, kuota, retry Chromium tetap lulus pada skenario sebelumnya.
- `test:desktop` 5/10: lima kontrak historis meminta `app/next/src-tauri`. `test:r2` berhenti `qa-p04` karena `p2-parity.json` tidak tersedia. Klasifikasi: shell/fixture historis dan runtime native, bukan hasil negatif build Windows. Seluruh tes profesional Q10 belum lulus.

## Checkpoint cetak dan Kurva S

- E2E Chromium `EDGE_PATH=<browser> PYTHONPATH=<direktori PyMuPDF> node tests/run-report-group.mjs tests/r2/qa-e2e.test.ts`: **23/23 cek**. PDF native-media 1 halaman, stress 5 halaman, tombol 1 halaman: angka Rp790.000,00 ada dan tidak ada penanda UI/halaman kosong. Dialog OS digantikan stub untuk tes tombol; tidak membuktikan Windows.
- Saat dijalankan serentak dengan build berat, sebuah percobaan mengulang sebelum snapshot katalog terakhir benar-benar tersimpan dan gagal dari X13. Runner kini menunggu nilai harga dan revisi pada snapshot tersimpan sebelum reload dan tetap gagal bila prasyarat tidak tercapai; rerun terisolasi 23/23. Ini tidak menutup konkurensi penyimpanan.
- `print-l6-a15` 15/15, Kendali 23/23, G4 14/14, P9 41/41. Typecheck dan kedua bundel berhasil. Tes native masih belum dijalankan.

## Cakupan gedung Dokumen 29

Kendali **25/25**, termasuk gedung aktif/terpilih, pergantian sheet aktif, referensi cakupan hilang, dan pembacaan kembali OOXML dengan pembaca independen. Kasus gedung B mulai 12 Januari dibanding A 5 Januari, B sendiri 50% pada minggu ke-2. G4 14/14, Kendali UI 1/1, P9 41/41 pada putaran integrasi. Typecheck dan kedua bundel lulus pada implementasi akhir. Tidak ada klaim PDF Dokumen 29, E2E UI cakupan, atau Windows pada putaran ini.
