/** Katalog dokumen paket cetak Titik Rancang Estimator (3 buku). */

export type DocKind = "otomatis" | "data" | "formulir";

export type DocDef = {
  book: number;
  orderNo: number;
  code: string;
  title: string;
  kind: DocKind;
  printKey: string | null;
  paper: "A4" | "A3";
  note: string;
  needsProgress?: boolean;
};

export const DOCUMENT_CATALOG: DocDef[] = [
  { book: 1, orderNo: 1, code: "B1-01", title: "Sampul", kind: "otomatis", printKey: "sampul", paper: "A4", note: "Identitas proyek, logo template, nomor dokumen dan revisi." },
  { book: 1, orderNo: 2, code: "B1-02", title: "Identitas dan Pengesahan", kind: "data", printKey: "pengesahan", paper: "A4", note: "Ruang tanda tangan dan daftar revisi." },
  { book: 1, orderNo: 3, code: "B1-03", title: "Daftar Isi dan Dasar Estimasi", kind: "data", printKey: "dasar", paper: "A4", note: "Lingkup, asumsi, pengecualian, acuan harga dan aturan ukur." },
  { book: 1, orderNo: 4, code: "B1-04", title: "Rekapitulasi RAB", kind: "otomatis", printKey: "rekap", paper: "A4", note: "Nilai per kelompok, komponen tambahan, pajak, pembulatan, terbilang." },
  { book: 1, orderNo: 5, code: "B1-05", title: "RAB Terperinci", kind: "otomatis", printKey: "rab", paper: "A4", note: "Kode WBS, uraian, satuan, volume, HSP dan jumlah." },
  { book: 1, orderNo: 6, code: "B1-06", title: "Daftar Kuantitas Tanpa Harga (BOQ)", kind: "otomatis", printKey: "boq", paper: "A4", note: "Kolom harga dihilangkan dari data yang diterbitkan." },
  { book: 1, orderNo: 7, code: "B1-07", title: "Backup Volume", kind: "otomatis", printKey: "backup", paper: "A4", note: "Perhitungan per elemen, rincian manual, rumus dan subtotal." },
  { book: 1, orderNo: 8, code: "B1-08", title: "AHSP", kind: "otomatis", printKey: "ahsp", paper: "A4", note: "Satu bagian per kode analisis yang dipakai." },
  { book: 1, orderNo: 9, code: "B1-09", title: "Daftar Harga Satuan Pekerjaan", kind: "otomatis", printKey: "hsp", paper: "A4", note: "HSP beserta sumber analisis." },
  { book: 1, orderNo: 10, code: "B1-10", title: "Daftar Harga Satuan Dasar", kind: "otomatis", printKey: "hsd", paper: "A4", note: "Tabel upah, bahan dan alat terpisah dengan sumber." },
  { book: 1, orderNo: 11, code: "B1-11", title: "Biaya Penerapan SMKK", kind: "data", printKey: "smkk", paper: "A4", note: "Diisi dari komponen SMKK; rincian kebutuhan menunggu input." },
  { book: 1, orderNo: 12, code: "B1-12", title: "Lampiran Estimasi", kind: "otomatis", printKey: "lampiran", paper: "A4", note: "Rekap sumber daya, survei harga dan daftar revisi." },
  { book: 2, orderNo: 1, code: "B2-01", title: "Jadwal Induk & Gantt", kind: "otomatis", printKey: "jadwal", paper: "A3", note: "Gantt harian/mingguan, milestone, jalur kritis." },
  { book: 2, orderNo: 2, code: "B2-02", title: "Kurva S, Deviasi & Proyeksi", kind: "otomatis", printKey: "kurva-s", paper: "A3", note: "Rencana baseline, revisi, aktual, deviasi.", needsProgress: true },
  { book: 2, orderNo: 3, code: "B2-03", title: "Kalender Kerja & Target Mingguan", kind: "data", printKey: "kalender", paper: "A4", note: "Hari kerja, libur, target dua/empat minggu." },
  { book: 2, orderNo: 4, code: "B2-04", title: "Kebutuhan & Jadwal Pengadaan", kind: "data", printKey: "pengadaan", paper: "A4", note: "Kebutuhan sumber daya dari AHSP; tanggal pesan menunggu input." },
  { book: 2, orderNo: 5, code: "B2-05", title: "Kebutuhan Tenaga Kerja & Alat", kind: "otomatis", printKey: "sumber-daya", paper: "A4", note: "Rekap per sumber daya dan estimasi orang-hari." },
  { book: 2, orderNo: 6, code: "B2-06", title: "Arus Kas & Rencana Termin", kind: "data", printKey: "arus-kas", paper: "A4", note: "Termin mengikuti kontrak; menunggu data kontrak." },
  { book: 2, orderNo: 7, code: "B2-07", title: "RAP Internal", kind: "data", printKey: "rap", paper: "A4", note: "Paket internal; tidak boleh masuk paket pemilik/penawaran." },
  { book: 2, orderNo: 8, code: "B2-08", title: "Daftar Gambar Kerja & Revisi", kind: "data", printKey: "gambar", paper: "A4", note: "Dari sheet Revit yang tersedia; sheet belum ada ditandai." },
  { book: 2, orderNo: 9, code: "B2-09", title: "Draf RKS & Spesifikasi Teknis", kind: "formulir", printKey: "rks", paper: "A4", note: "Draf berpenanda; butuh penanggung jawab teknis." },
  { book: 2, orderNo: 10, code: "B2-10", title: "Rencana Mutu, ITP & Checklist", kind: "formulir", printKey: "itp", paper: "A4", note: "Formulir pemeriksaan; hasil tidak dikarang." },
  { book: 2, orderNo: 11, code: "B2-11", title: "Register Dokumen K3 & Lingkungan", kind: "formulir", printKey: "k3", paper: "A4", note: "Register dokumen; status menunggu unggahan." },
  { book: 3, orderNo: 1, code: "B3-01", title: "Laporan Harian", kind: "formulir", printKey: "harian", paper: "A4", note: "Cuaca, tenaga, alat, material, kendala, foto." },
  { book: 3, orderNo: 2, code: "B3-02", title: "Laporan Mingguan", kind: "data", printKey: "mingguan", paper: "A4", note: "Rekap dari catatan harian dan Kurva S.", needsProgress: true },
  { book: 3, orderNo: 3, code: "B3-03", title: "Laporan Bulanan", kind: "data", printKey: "bulanan", paper: "A4", note: "Rekap periode; tidak menghitung volume ganda.", needsProgress: true },
  { book: 3, orderNo: 4, code: "B3-04", title: "Opname Bersama & Lembar Ukur", kind: "data", printKey: "opname", paper: "A4", note: "Volume disetujui per item dan bukti.", needsProgress: true },
  { book: 3, orderNo: 5, code: "B3-05", title: "Sertifikat Pembayaran (MC)", kind: "data", printKey: "mc", paper: "A4", note: "Nilai prestasi dari progres disetujui, bukan tagihan aktual.", needsProgress: true },
  { book: 3, orderNo: 6, code: "B3-06", title: "RFI, Instruksi Lapangan & Permintaan Pemeriksaan", kind: "formulir", printKey: "rfi", paper: "A4", note: "Formulir kosong/draf; nomor diisi saat digunakan." },
  { book: 3, orderNo: 7, code: "B3-07", title: "Persetujuan Material", kind: "formulir", printKey: "material", paper: "A4", note: "Formulir persetujuan; tidak mengarang persetujuan." },
  { book: 3, orderNo: 8, code: "B3-08", title: "Notulen Rapat & NCR", kind: "formulir", printKey: "ncr", paper: "A4", note: "Catatan ketidaksesuaian dan tindak lanjut." },
  { book: 3, orderNo: 9, code: "B3-09", title: "Register Pekerjaan Tambah-Kurang", kind: "data", printKey: "tambah-kurang", paper: "A4", note: "Perbandingan revisi dan pengaruh waktu." },
  { book: 3, orderNo: 10, code: "B3-10", title: "Daftar Cacat & Commissioning", kind: "formulir", printKey: "cacat", paper: "A4", note: "Hasil pengujian tidak diisi otomatis." },
  { book: 3, orderNo: 11, code: "B3-11", title: "Berita Acara Serah Terima", kind: "formulir", printKey: "serah-terima", paper: "A4", note: "Draf menunggu pemeriksaan dan tanda tangan." },
  { book: 3, orderNo: 12, code: "B3-12", title: "Manual O&M dan Garansi", kind: "formulir", printKey: "oem", paper: "A4", note: "Dokumen pemasok; belum dilampirkan." },
];

export const BOOK_LABEL: Record<number, string> = {
  1: "Buku 1 — RAB dan Engineer's Estimate",
  2: "Buku 2 — Rencana Pelaksanaan",
  3: "Buku 3 — Administrasi, Progres, dan Serah Terima",
};

export const PACKAGE_PROFILES: Record<string, { label: string; description: string; exclude: string[] }> = {
  pemilik: {
    label: "Paket Pemilik",
    description: "RAB, jadwal, kurva S, dan laporan progres untuk pemilik pekerjaan.",
    exclude: ["rap", "ncr"],
  },
  penawaran: {
    label: "Penawaran Tanpa Harga",
    description: "BOQ tanpa harga, metodologi, jadwal, dan dokumen penawaran. Data biaya internal disaring.",
    exclude: ["rab", "rekap", "backup", "hsp", "hsd", "lampiran", "smkk", "rap", "mc", "arus-kas"],
  },
  internal: {
    label: "Paket Internal",
    description: "Seluruh dokumen termasuk RAP internal, margin, dan analisis harga.",
    exclude: [],
  },
  lapangan: {
    label: "Paket Lapangan",
    description: "Formulir lapangan, laporan harian, ITP, dan jadwal jangka pendek.",
    exclude: ["rab", "rekap", "backup", "ahsp", "hsp", "hsd", "lampiran", "rap", "arus-kas"],
  },
};

export function defaultDocuments() {
  return DOCUMENT_CATALOG.map((doc) => ({
    book: doc.book,
    orderNo: doc.orderNo,
    code: doc.code,
    title: doc.title,
    kind: doc.kind,
    status: doc.kind === "otomatis" ? "siap" : doc.kind === "data" ? "perlu-data" : "formulir",
    preparedBy: "Estimator",
    checkedBy: "",
    revision: "Rev.1",
    note: doc.note,
  }));
}
