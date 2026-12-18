# Status 15 temuan audit

Bukti awal dan cara mereproduksi: [LAPORAN-AUDIT.md](LAPORAN-AUDIT.md), [AUDIT-RILIS.md](AUDIT-RILIS.md). Status ini menggantikan status lama bila berbeda; “parsial” bukan kelulusan rilis.

| ID | Status | Implementasi / bukti / risiko |
|---|---|---|
| P0-01 | Parsial, kontrak T1 hijau | `17bc36c`: alamat logis di `types/volumeP1/A12`, UI `volumeP2`, dan audit P9. 84,8 tetap; range + hide + JSON + pemulihan susunan diuji. Kompatibilitas versi aplikasi lama yang menolak medan baru dan paritas Rust perlu divalidasi; undo/redo desktop, alamat lintas tabel, dan penamaan parameter belum ditutup. |
| P0-02 | Parsial, kontrak T5 hijau | `a19e3eb` dan `17bc36c`: `volumeP7` memakai A12 untuk tabel tanpa referensi graf, PDF/XLSX dibaca balik = 35. Jalur P4 bertabel referensi eksplisit dan kontrak satu revisi seluruh dokumen belum ditutup. |
| P0-03 | Parsial, kontrak T2/T3 hijau | `17bc36c` resolver formula tabel menandai siklus A1, alias dan dependen lintas baris; `e6e15d8` menelusuri agregasi P4 lintas gedung. Integrasi formula/rujukan lintas tabel/sheet penuh belum diverifikasi. |
| P0-04 | Parsial | `d13bc06`: stale tab sekuensial diblokir dan diuji. Compare-and-write simultan belum atomik; risiko kehilangan data tetap terbuka. |
| P0-05 | Parsial | `4fffd20`/`6c5ddd1`: inventaris biaya langsung satu kali per pekerjaan; Kendali menampilkan 400.000 / 100.000 / 300.000 / 25% dan alasan pekerjaan bebas. Jadwal menunjukkan nilai yang belum masuk. Belum ada pemetaan kegiatan pekerjaan bebas; daftar UI membatasi tampilan awal 50, domain menyimpan seluruh daftar. |
| G0-01 | BLOCKED | Windows/Cargo tidak tersedia. `scripts/check-windows.ps1` menyiapkan build saja, belum dijalankan; bukti penyimpanan, kegagalan disk, dan pemulihan wajib terpisah. |
| P1-01 | Terbuka | Kendali gabungan tetap 62,5% pada fixture. Pilihan cakupan UI dan ekspor Dokumen 29 belum sinkron. |
| P1-02 | Terbuka | Rerun Chromium X15 dan baca ulang PyMuPDF: 790.000,00 ada, Navigator masih ikut tercetak. Verifikator zlib masih salah negatif. |
| P1-03 | Parsial | `d010afb`: gagal impor menjaga undo/redo; status cadangan, pilihan/draf serta semua tipe kegagalan belum ditutup. |
| P1-04 | Terbuka | M01 masih perlu kontrak alias/spesifikasi/satuan tanpa melemahkan proteksi harga manual. |
| P1-05 | Parsial | `fbe2eee`: struktur tab ribbon dan relasi tombol Multi diperbaiki. Axe worksheet awal turun dari 4 aturan/13 kemunculan ke 3/11; grid, nama tombol, interaksi bersarang, dan pembaca layar masih terbuka. |
| P1-06 | Terverifikasi untuk Dokumen 09 | `4df24bc`: teks pelanggan tanpa `compute()`/`wiring A12`; `p2-e-1` 4/4. Tidak berarti semua dokumen bebas istilah internal. |
| P1-07 | Parsial | `17bc36c`: mode penerimaan memisahkan dua bukti persis, tidak mengedit assertion; bukti 2/2 pada `aac304f`. `ee8006d` mengaktifkan `EDGE_PATH`; E2E 20/21. CI/native fixture dan pembaca PDF masih terbuka. |
| P1-08 | BLOCKED sebagian | Bundel `bundle:r2` lulus. Shell kanonis `app/studio/src-tauri`, target lama terpisah `app/Cargo.toml`; ikon rujukan belum ada dan bundling nonaktif. `next_compute/src/volume_p3.rs` punya empat stub `unimplemented!()`; jangan sambungkan ke produksi. |
| P2-01 | Parsial | `4a56258`: tes masa depan menggunakan `VOLUME_SCHEMA + 1` dan skema 7 tanpa `multiRab` diuji terpisah. N6 31/31. Matriks native lintas format belum diverifikasi. |

## Pembaruan cetak dan Dokumen 29

- **P1-02 — terverifikasi di Chromium untuk laporan RAB, native Windows belum.** `0731ac3` mengisolasi `.paper` saat cetak browser dan mempertahankan jalur cetak tombol aplikasi; `d670293` menahan final jika laporan memiliki blocker. Pembaca PyMuPDF memeriksa semua halaman: cetak browser 1 halaman, stress pagination 5 halaman, tombol cetak 1 halaman; ketiganya memuat Rp790.000,00 tanpa penanda UI atau halaman kosong. Tombol memanggil host aplikasi, dialog native tidak diuji. `print-l6-a15` 15/15 setelah pemeriksaan handler Rust dibuat independen urutan (bukan tes native).
- **P1-01 — parsial.** `21f3d8c`: Dokumen 29 bisa memilih RAB aktif atau seluruh proyek melalui Parameter Laporan. Pratinjau dan pembangun XLSX memakai pengaturan yang sama; mode gabungan mengambil titik kalender, PV, progres dan cakupan dari Kendali. Tes domain membuktikan minggu ke-2 62,5% dan PV akhir Rp400.000 stabil setelah pindah RAB. Pilihan per gedung, pemetaan pekerjaan bebas dan inspeksi berkas fisik Dokumen 29 masih terbuka.

- **P1-01 — cakupan Dokumen 29 terverifikasi di domain/XLSX (`63d3cc8`).** Pilihan RAB aktif, Gedung aktif, gedung terpilih, dan seluruh proyek. Gedung terpilih membatasi analisis ke seluruh turunan node, walau sheet aktif berada di gedung lain; `rootId` tidak sah tidak fallback ke RAB aktif. Kalender dimulai dari cakupan terpilih. OH/PPN tidak ditambahkan pada PV biaya langsung. XLSX dibaca ulang secara independen: PV gedung B Rp300.000, pekerjaan bebas Rp120.000 diberi alasan, dan biaya Rp900.000 gedung A tidak ikut. Belum diuji interaktif dalam browser untuk pemilih ini; PDF fisik Dokumen 29 dan pemetaan pekerjaan bebas menjadi aktivitas tetap terbuka. Tampilan Jadwal masih per RAB, Kendali tetap tampilan gabungan.
