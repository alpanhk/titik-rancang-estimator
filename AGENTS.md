# Titik Rancang Estimator · cabang NEXT R2

Mulai di [panduan R2](docs/next-r2/README.md) dan [daftar tugas](docs/next-r2/TUGAS.md). Implementasikan hanya pekerjaan yang ditugaskan. Mulai cabang tugas dari `codex/next-r2-master-harga`. Jangan menggabungkan ke main, membuat rilis atau mengubah instalasi pengguna tanpa arahan tersendiri.

## Lokasi yang benar

- Antarmuka aktif ada di `next/src`. Gunakan `next/src/panels/RabDocument.tsx` dan `gridIO.ts` untuk menyamakan ketik dan tempel.
- Shell utama ada di `studio/src-tauri`, mesin di `studio/next_compute`, migrasi di `studio/next_migrate_copy` dan Excel di `studio/next_xlsx`. Dependensi R17 memakai Cargo.toml akar.
- `next/src-tauri` adalah kontrak N2 untuk regresi. Jangan membangun rilis R2 darinya. `next/Demo-Next.html` dari main dan panduan lama R17 adalah referensi historis.

## Aturan perubahan

1. Tambahkan tes gagal untuk perilaku yang ditugaskan, lakukan perubahan terkecil, lalu uji ulang. Hindari mengganti tampilan tabel di luar kebutuhan tugas.
2. Gunakan data sintetis. Jangan commit arsip Arena, data wilayah asli, file pelanggan, kredensial, keluaran kompilasi, hasil survei atau rekaman BIM. Simpan masukan lokal di luar repo. Periksa berkas yang ditambahkan dengan `git diff --cached --name-status`.
3. Pertahankan harga manual, snapshot proyek, ID pekerjaan, volume, navigasi keyboard dan undo. Jika input belum lengkap, tampilkan alasan di baris dan izinkan simpan draf. Jangan isi harga kosong dengan nol.
4. Gunakan keputusan terverifikasi hanya dalam cakupannya. Butuh satu pratinjau sebelum perubahan massal. Data publikasi, harga simulasi dan nilai proyek harus dapat dibedakan.
5. Sebelum menyerahkan, jalankan pengujian pada panduan R2. Catat revisi, perintah, hasil, bagian belum diuji, risiko dan cara membatalkan perubahan. Uji Node tidak membuktikan perilaku WebView2 atau hasil cetak Windows.
