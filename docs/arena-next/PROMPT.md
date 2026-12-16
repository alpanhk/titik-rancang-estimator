# PROMPT tahap Arena NEXT — siap salin

Prinsip basis (cegah mulai ulang): isi `ZIP terakhir` dari registry
[`README.md`](README.md) bagian "Brief tahap". Bila baris tahap belum terisi, basis
adalah baris terakhir yang terisi (baseline `9e66f589…426749a2c` bila semua kosong).

```text
TUGAS: Arena NEXT tahap <N? — judul singkat dari brief N?.md>
BASIS: ZIP terakhir <nama ZIP> SHA256=<hash dari registry docs/arena-next/README.md>
  Verifikasi SHA256 dulu; bila beda, BERHENTI dan laporkan. Jangan mulai dari
  baseline bila registry sudah punya ZIP tahap lebih tinggi.
SUMBER: ekstrak ZIP basis ke folder kerja next/.
KERJAKAN: <butir brief N?.md, hanya scope itu>
JANGAN: ubah R17 di luar scope tugas; jangan sertakan data asli/evidence/audit
  lokal/token/rahasia; jangan ubah lisensi atau pengaturan global; jangan mulai ulang dari nol.
VALIDASI (dari next/): npm ci; npm run test:domain (harap 24/24);
  node tests/progres-opname.cjs (29/29); node tests/bim-sync.test.mjs (9/9);
  npm run typecheck; rebuild demo ke temp dan bandingkan SHA256 bila demo berubah;
  nyatakan skenario yang tidak dijalankan.
SERAHKAN: Source-Next-<N?>.zip (tanpa node_modules/.next/evidence) + SHA256 +
  daftar berkas berubah vs ZIP basis + hasil validasi + daftar belum dikerjakan.
SELESAI bila: semua validasi di atas berstatus jelas dan ZIP dapat dibuka dari registry.
```

Contoh pengisian satu baris: ganti `<N?>`, `<nama ZIP>`, `<hash>`, dan isi `KERJAKAN`
dari brief tahap tersebut; sisanya dibiarkan persis.
