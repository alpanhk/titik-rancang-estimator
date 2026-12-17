# Titik Rancang Estimator · NEXT R2

**[Mulai pengembangan R2](docs/next-r2/README.md)** · [Tugas P0 dan antrean agen](docs/next-r2/TUGAS.md) · [Kontrak sintetis](docs/next-r2/KONTRAK.md) · [Petunjuk agen](AGENTS.md)

Cabang integrasi untuk sumber NEXT L110, master sumber daya dan otomatisasi harga. Mulai di P0.1. Panduan R17 di bawah ini dipertahankan sebagai arsip. Tautan arsip main dan demo lama tidak memuat sumber R2.

## Studio R17 · Dokumentasi terdahulu

[**Analisis tiga video untuk Arena**](outputs/analisis-video/README.md) · [Atlas PDF](outputs/analisis-video/Atlas.pdf) · 48 cuplikan CIVIL STUDIO, Open BIM Quantities dan Plexos Project.

[**Mulai di sini untuk agen browser**](ARENA.md) · [Audit lengkap PDF](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026/Audit-Estimator-R17.pdf) · [Unduh seluruh repositori](https://github.com/alpanhk/titik-rancang-estimator/archive/refs/heads/main.zip)

R17 adalah aplikasi estimator Windows offline berbasis Rust, React dan Tauri. Kode utama ada di akar repositori. Dokumen audit 15 Desember 2026 memisahkan temuan dari usulan yang masih memerlukan persetujuan.

| Bagian | Lokasi |
|---|---|
| Mesin perhitungan, persistensi dan ekspor | [src](src) |
| Antarmuka, jembatan desktop dan aset visual | [studio](studio) |
| Konektor Revit 2027 | [revit](revit) |
| Uji dan pengemasan | [tests](tests), [uji](uji), [qa-r17](qa-r17), [packaging](packaging) |
| Dokumentasi audit | [Dokumen, gambar, lampiran dan ZIP](outputs/Audit%20Estimator%20R17%20-%2015%20Desember%202026) |
| Referensi historis | [Estimator terdahulu](legacy), [web Next.js dan add-in v2](arena-src) |

Lihat [petunjuk pengembangan](ARENA.md) sebelum membangun. [BUILD.md](BUILD.md) mencakup juga instruksi historis untuk lingkungan internal. Database dan proyek operasional tidak didistribusikan.

## Arena NEXT

Sumber Estimator NEXT (demo offline `next/Demo-Next.html` + sumber Next/React di folder `next/`) dan brief tahap N1–N6 tersedia di [docs/arena-next/README.md](docs/arena-next/README.md). Panduan demo: [next/BACA-DULU.md](next/BACA-DULU.md).
