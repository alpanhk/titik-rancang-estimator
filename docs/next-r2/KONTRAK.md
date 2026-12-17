# Kontrak kerja R2

[Daftar tugas](TUGAS.md) · [Proyek uji sederhana](../../next/tests/r2/pilot.json) · [Kasus pemetaan](../../next/tests/r2/mapping-cases.json)

## Pemisahan identitas dan harga

| Data | Kunci dan isi | Aturan |
|---|---|---|
| Sumber daya | ID stabil, jenis, nama, spesifikasi, unit baku | Kode tampilan dan nama tidak cukup untuk menentukan identitas. |
| Padanan | Penerbit, edisi, bidang, ID asal, posisi baris, ID master, syarat, bukti dan status | Bedakan padanan proyek dan padanan umum. Bila versi bukti berubah, periksa ulang. |
| Observasi | ID, sumber daya, lokasi, periode, edisi, satuan dan rentang harga | Simpan min dan maks. Pajak, ongkir dan tanggal yang tidak diketahui tetap ditandai. |
| Keputusan | Analisis, sumber dan versi, faktor, harga efektif, alasan, waktu, cakupan dan revisi | Pencarian tidak mengubah proyek. Harga terkunci dan override bertahan. |

Urutan harga adalah override proyek yang sah → harga terkunci → harga wilayah yang telah disetujui. Jalur simulasi lama tetap terpisah. Faktor buku simulasi tidak berlaku pada harga lokal yang sudah efektif. AHSP dan HSPK dengan kode sama tetap punya identitas berbeda. Simpan rincian langsung dan tarif terbitan terpisah. Terapkan overhead dan profit sekali menurut aturan eksklusif N3.

## Antarmuka usulan

```ts
type State = "ready" | "review" | "missing" | "blocked";
type Decision = {
  rowIds: string[];
  state: State;
  reason: string;
  resourceId?: string;
  observationId?: string;
  effective?: number;
};
type ChangeSet = {
  projectId: string;
  revision: number;
  catalogVersion: string;
  decisions: Decision[];
  before: number;
  after: number | null;
};
```

`resolvePrices` mengelompokkan pengulangan yang benar-benar identik dalam konteks yang sama. `previewApply` menghasilkan ChangeSet tanpa memutasi proyek. `applyApproved` menolak revisi basi dan menerapkan pilihan dalam satu transaksi undo. Jika nilai belum lengkap, tampilkan subtotal berlabel draf atau tanda kosong. Jangan menyajikan total final rekaan.

**Otomatisasi.** Isi otomatis hanya jika padanan terverifikasi, harga sah, kebijakan rentang jelas dan konteks sesuai. Nama mirip adalah saran. Tampilkan alasan dan paling banyak tiga alternatif. Jangan menyalin harga kota lain, mengubah jam ke hari, atau membagi harga per kemasan tanpa bukti. Penolakan dan pilihan dapat diingat dalam cakupan proyek dan versi yang sama.

## Angka acuan sintetis

`SYN-A` memerlukan 3 × 4.000 + 0,25 × 80.000 = 32.000 per m². Volume 10 m² menghasilkan 320.000 sebelum tarif. Dengan tarif 10% hasil 352.000. Setelah harga bahan diganti manual menjadi 5.000, hasil 385.000. Perubahan sumber harga tidak boleh menimpa nilai tersebut.

`pilot.test.ts` menguji kalkulasi TS yang ada. Hash di fixture hanya penanda simulasi, bukan bukti verifikasi kriptografis. Tujuh kasus di `mapping-cases.json` adalah spesifikasi untuk pengembang P0.2. Uji integritas fixture terpisah dari uji penerimaan fitur yang belum ada. Jangan membuat tes lulus dengan mengembalikan kolom harapan.
