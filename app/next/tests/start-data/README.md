# START_DATA — artefak persiapan uji penyimpanan

Direktori ini berisi artefak QA terisolasi untuk empat area penyimpanan:

| Berkas | Area | Sifat |
|---|---|---|
| `01-race-dua-penulis.test.ts` + `race-worker.mjs` | race dua penulis (dua proses, store asli) | pengukuran + invarian |
| `02-transaksi-impor.test.ts` | transaksi impor (gagal tulis, tab lain, sukses, cadangan) | invarian transaksi |
| `03-migrasi.test.ts` | migrasi volume & amplop skema | tanpa kehilangan data |
| `04-hash-penyimpanan.test.ts` | hash penyimpanan (SHA-256, jurnal berantai) | paritas + deteksi rusak |

**Tidak ada PASS produk yang diberikan oleh artefak ini.** Tes mencatat hasil apa
adanya: race yang berhasil direproduksi dilaporkan sebagai temuan (update hilang),
bukan dinyatakan lulus. Semua data sintetis; tidak menyentuh berkas pengguna.

Ruang lingkup tulis: hanya direktori ini. Tidak ada sumber produk yang diubah.

## Menjalankan (dari `app/next`)

```
node tests/run-report-group.mjs tests/start-data/01-race-dua-penulis.test.ts
node tests/run-report-group.mjs tests/start-data/02-transaksi-impor.test.ts
node tests/run-report-group.mjs tests/start-data/03-migrasi.test.ts
node tests/run-report-group.mjs tests/start-data/04-hash-penyimpanan.test.ts
```

Runner membundel tes dengan esbuild dari `app/next/node_modules` (cache JS_CACHE)
dan menjalankannya dengan `node --test`. `race-worker.mjs` dijalankan sebagai dua
proses anak oleh tes 01; ia mengimpor `src/core/store.ts` asli lewat type stripping
Node dan localStorage tiruan berbasis berkas.

## Invarian yang diperiksa

- Race: tulisan akhir selalu utuh milik tepat salah satu penulis (tidak robek),
  dan jendela race benar-benar terjadi (penulis kedua menimpa tulisan pertama
  setelah membaca acuan basi). Jumlah update yang hilang dicatat di log.
- Impor: kegagalan tulis atau perubahan dari tab lain tidak mengubah state,
  undo/redo, maupun isi tersimpan (hash sama); impor sukses = satu transaksi
  dengan cadangan terverifikasi; dua impor pada milidetik sama tidak bertabrakan.
- Migrasi: bentuk lama → tabel volume bolak-balik tanpa kehilangan data; bentuk
  campuran/versi asing/baris rusak ditolak eksplisit; skema lama dengan data
  volume dibuka dan disimpan sebagai skema 8; skema masa depan ditolak.
- Hash: SHA-256 TS = node:crypto; checksum jurnal O16 dapat dihitung ulang
  independen; perubahan isi, rantai, urutan, dan ekor robek dibedakan; payload
  proyek stabil pada siklus simpan→muat.
