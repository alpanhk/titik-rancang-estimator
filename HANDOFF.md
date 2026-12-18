# Serah terima — Q1 parsial

Basis `1d083e02373b14676ce25a9d6ef0128ac5efad1d`. Hanya fixture sintetis.

- `cd app/next && npm ci` berhasil. Dari akar, `node P9/run.mjs` mereproduksi 32/38 lulus. Setelah T4: 34/39 lulus (33/38 asli dan 1 regresi baru), 5 gagal.
- T4: laporan sebelumnya menghitung salinan sheet tanpa konteks Multi-RAB. Rekonsiliasi sekarang mengaktifkan sheet sumber pada salinan proyek lewat `switchSheet`, sehingga referensi lintas gedung tetap tersedia. IA-4 cocok 2,5 bahkan saat sheet lain aktif. Tidak ada perubahan format penyimpanan atau UI.
- T1 (dua uji), T2, T3, T5 belum selesai. Dua tes `BUKTI` mengunci perilaku yang bertentangan dengan kontrak: T2 mewajibkan cache siklik 7 dari P2 dan A12, T5 mewajibkan 999 di dokumen/PDF/XLSX. Assertion asli tetap utuh; 38/38 dengan perbaikan nyata tidak dapat dicapai tanpa keputusan tentang tes bukti historis itu.
- Q2–Q10 belum dikerjakan. Perlu uji presisi TS/Rust, migrasi dan pemulihan berkas, regresi UI, ekspor, serta pengukuran proyek besar. T4 menghitung sekali per sheet laporan; biaya proyek besar belum diukur. Setelah integrasi dengan aset lengkap, ulangi regresi data sebelum rilis.
- Belum ada bukti Windows: pengujian desktop, Save As/jurnal native, DPI, detach/reattach, pelepasan monitor kedua, installer serta build CLI/GUI dan hash belum diverifikasi.
