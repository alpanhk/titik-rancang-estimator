// Builder laporan kelompok G1 Dokumen60 (ID 01–14). Satu sumber data: compute()/summarize() +
// fungsi domain yang ada. Sel turunan memakai scl/pcell/dcell/pctcell dari contract.ts.
// Input wajib hilang -> blockers + petunjuk (tahan final), tidak mengarang angka.
import { ahspCalc, ohpPct, projectResources, snapshotPriceOf } from "@/domain/compute";
import type { Computed, Summary } from "@/domain/compute";
import type { Project, Resource, VolRow } from "@/domain/types";
import { VOL_KINDS, volRowValue } from "@/domain/volume";
import { PRICE_BOOKS, priceBook } from "@/data/master";
import {
  chapterRows,
  doc,
  fadd,
  fpct,
  fround,
  fsub,
  groupSumUnitSafe,
  heldSection,
  itemRows,
  pctsum,
  scl,
  pcell,
  sumidx,
  vadd,
  vpct,
  vround,
  vsub,
} from "./contract";
import type { Cell, Column, ReportBuilder, ReportCtx, Section } from "./contract";

const col = (label: string, kind: Column["kind"], unit?: string): Column => ({ label, kind, ...(unit ? { unit } : {}) });
const errBlockers = (c: Computed): string[] => c.issues.filter((i) => i.sev === "error").map((i) => `${i.id}: ${i.msg}`);
const signRoleOf = (p: Project): string | undefined => (p.info.pemilik?.trim() ? p.info.pemilik : undefined);
const padFoot = (label: string, value: Cell, amtCol: number, nCols: number): Cell[] => {
  const r: Cell[] = Array.from({ length: nCols }, () => "");
  r[0] = label;
  r[amtCol] = value;
  return r;
};
/** Footer summarize 7 baris (pola laporan RAB lama laporan.tsx:100-129).
 *  aCell dari pemanggil (populasi murni: scl utk BoQ / sumidx baris level-0 utk RAB);
 *  X polos dari summarize (subhimpunan NONPPN tak terpetakan ke sel baris); sisanya formula antar-foot. */
const foot7 = (sum: Summary, amtCol: number, nCols: number, aCell: Cell): Cell[][] => [
  padFoot("Jumlah (sebelum pajak)", aCell, amtCol, nCols),
  padFoot("Pekerjaan tidak dikenakan pajak (NONPPN)", sum.x, amtCol, nCols),
  padFoot("Dasar pengenaan pajak (A − NONPPN)", fsub(sum.dpp, amtCol, 0, 1), amtCol, nCols),
  padFoot(`PPN ${sum.ppnRate}%`, fpct(sum.pajak, amtCol, 2, sum.ppnRate), amtCol, nCols),
  padFoot("Total akhir", fadd(sum.totalAkhir, amtCol, 0, 3), amtCol, nCols),
  padFoot("Dibulatkan", fround(sum.bulat, amtCol, 4), amtCol, nCols),
  padFoot("Pembulatan (koreksi)", fsub(sum.pembulatan, amtCol, 5, 4), amtCol, nCols),
];
const EMPTY_MSG = "Belum ada pekerjaan (item) pada proyek — isi pekerjaan pada RAB terlebih dahulu; laporan ditahan, bukan templat kosong.";

// ---------- 01 RAB ----------
const rab: ReportBuilder = (ctx) => {
  const { p, c, sum } = ctx;
  if (c.nItems === 0) {
    return doc(ctx, "01", "RAB", "Perencanaan",
      "Rencana Anggaran Biaya lengkap per baris compute() beserta rekap pajak dan pembulatan summarize().",
      [heldSection("RAB", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces: ["Sumber: compute() (c.rows) + summarize() (sum.a/x/dpp/pajak/totalAkhir/bulat/pembulatan)."], signRole: signRoleOf(p) });
  }
  const AMT = 5;
  const rows: Cell[][] = c.rows.map((r, gi) => {
    if (r.type === "item") return [r.no, r.name, r.unit, r.volume, r.price, pcell(r.total, 3, 4)];
    const idxs: number[] = [];
    for (let j = gi + 1; j < c.rows.length && c.rows[j].level > r.level; j++) if (c.rows[j].type === "item") idxs.push(j);
    return [r.no, r.name, r.unit, "", "", sumidx(r.total, AMT, idxs)];
  });
  const topIdx = c.rows.flatMap((r, i) => (r.level === 0 ? [i] : []));
  return doc(ctx, "01", "RAB", "Perencanaan",
    "Rencana Anggaran Biaya lengkap per baris compute() beserta rekap pajak dan pembulatan summarize().",
    [{
      title: "Rencana Anggaran Biaya",
      columns: [col("No", "text"), col("Uraian Pekerjaan", "text"), col("Sat", "text"), col("Volume", "num"), col("Harga Satuan (Rp)", "money"), col("Jumlah Harga (Rp)", "money")],
      rows,
      foot: foot7(sum, AMT, 6, sumidx(sum.a, AMT, topIdx)),
    }],
    {
      blockers: errBlockers(c),
      traces: ["Baris dari compute() c.rows apa adanya (bab+sub bab+item); jumlah item = volume × harga satuan (pcell prod:3,4); jumlah bab = SUM baris item keturunannya (sumidx), footer A = SUM baris level-0. Footer 7 baris dari summarize()."],
      terbilang: sum.bulat,
      signRole: signRoleOf(p),
    });
};

// ---------- 02 Rekap RAB ----------
const rekapRab: ReportBuilder = (ctx) => {
  const { p, c, sum } = ctx;
  const chapters = chapterRows(c);
  if (c.nItems === 0 || chapters.length === 0) {
    return doc(ctx, "02", "Rekap RAB", "Perencanaan",
      "Rekap jumlah dan bobot tiap bab level-0 dari chapterRows compute().",
      [heldSection("Rekap RAB", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces: ["Sumber: chapterRows(c) level-0 + summarize()."], signRole: signRoleOf(p) });
  }
  const AMT = 2;
  const rows: Cell[][] = chapters.map((r) => {
    const bobot = sum.a > 0 ? (r.total / sum.a) * 100 : null;
    return [r.type === "group" ? r.no : "—", r.name, r.total, pctsum(bobot, AMT)];
  });
  const foot: Cell[][] = [
    padFoot("A. Jumlah (sebelum pajak)", scl(sum.a, AMT), AMT, 4),
    padFoot("B. Dasar pengenaan pajak", sum.dpp, AMT, 4),
    padFoot(`C. PPN ${sum.ppnRate}%`, fpct(sum.pajak, AMT, 1, sum.ppnRate), AMT, 4),
    padFoot("D. Total akhir", fadd(sum.totalAkhir, AMT, 0, 2), AMT, 4),
    padFoot("E. Dibulatkan", fround(sum.bulat, AMT, 3), AMT, 4),
  ];
  return doc(ctx, "02", "Rekap RAB", "Perencanaan",
    "Rekap jumlah dan bobot tiap bab level-0 dari chapterRows compute().",
    [{
      title: "Rekapitulasi per bab",
      columns: [col("No", "text"), col("Uraian Pekerjaan", "text"), col("Jumlah Harga (Rp)", "money"), col("Bobot (%)", "pct")],
      rows,
      foot,
    }],
    {
      blockers: errBlockers(c),
      traces: [`Bab dari chapterRows(c) (level 0); bobot = jumlah bab / summarize().a × 100 (pctcell kolom Jumlah terhadap total kolom Jumlah/footer A). Footer A–E sama seperti laporan rekap lama (laporan.tsx).`],
      terbilang: sum.bulat,
      signRole: signRoleOf(p),
    });
};

// ---------- 03 BoQ ----------
const boq: ReportBuilder = (ctx) => {
  const { p, c, sum } = ctx;
  const items = itemRows(c);
  if (items.length === 0) {
    return doc(ctx, "03", "BoQ", "Perencanaan",
      "Daftar kuantitas pekerjaan (item saja tanpa baris bab) dengan harga satuan dan jumlah.",
      [heldSection("BoQ", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces: ["Sumber: itemRows(c) + summarize()."], signRole: signRoleOf(p) });
  }
  const AMT = 6;
  const rows: Cell[][] = items.map((r) => [r.path, r.ahsp || "—", r.name, r.unit, r.volume, r.price, pcell(r.total, 4, 5)]);
  return doc(ctx, "03", "BoQ", "Perencanaan",
    "Daftar kuantitas pekerjaan (item saja tanpa baris bab) dengan harga satuan dan jumlah.",
    [{
      title: "Bill of Quantity (item saja, tanpa baris bab — beda dari 01 RAB)",
      columns: [col("No", "text"), col("Kode AHSP", "text"), col("Uraian", "text"), col("Satuan", "text"), col("Volume", "num"), col("Harga Satuan (Rp)", "money"), col("Jumlah (Rp)", "money")],
      rows,
      foot: foot7(sum, AMT, 7, scl(sum.a, AMT)),
    }],
    {
      blockers: errBlockers(c),
      traces: ["Item saja dari itemRows(c); jumlah = volume × harga satuan (pcell prod:4,5) baris compute(); footer summarize() sama seperti 01."],
      terbilang: sum.bulat,
      signRole: signRoleOf(p),
    });
};

// ---------- 04 AHSP ----------
const ahspReport: ReportBuilder = (ctx) => {
  const { p, c } = ctx;
  const pc = ohpPct(p);
  const codes = [...new Set(itemRows(c).map((r) => r.ahsp).filter(Boolean))].sort();
  const blockers: string[] = [];
  const traces: string[] = [`Per kode: ahspCalc(code, ohpPct(p)=${pc}%, p.priceOv, p) — baris komponen koefisien × harga efektif.`];
  const sections: Section[] = [];
  for (const code of codes) {
    const calc = ahspCalc(code, pc, p.priceOv, p);
    if (!calc) {
      blockers.push(`Kode AHSP ${code} tidak dikenal di database (ahspCalc null) — perbaiki kode AHSP pada pekerjaan terkait atau tambahkan analisa; rincian kode ini ditahan.`);
      continue;
    }
    if (calc.empty) blockers.push(`AHSP ${code} belum memiliki komponen (comps kosong) — harga satuan menjadi Rp0; lengkapi komponen analisa.`);
    if (calc.missing.length) blockers.push(`Komponen AHSP ${code} hilang dari master/proyek: ${calc.missing.join(", ")} — lengkapi sumber daya.`);
    if (calc.badCoef.length) blockers.push(`Koefisien komponen AHSP ${code} tidak sah: ${calc.badCoef.join(", ")}.`);
    if (calc.badPrice.length) blockers.push(`Harga efektif komponen AHSP ${code} tidak positif (koefisien > 0): ${calc.badPrice.join(", ")} — isi harga dasar/override.`);
    const AMT = 5;
    const rows: Cell[][] = calc.lines.map((l) => [l.r.id, l.r.name, l.r.unit, l.coef, l.effPrice, pcell(l.amount, 3, 4)]);
    const nLines = calc.lines.length;
    rows.push(["Jumlah biaya langsung (direct: upah+bahan+alat)", "", "", "", "", sumidx(calc.direct, AMT, Array.from({ length: nLines }, (_, i) => i))]);
    rows.push(["", `Overhead & profit ${pc}% dari biaya langsung`, "", pc / 100, calc.direct, pcell(calc.ohp, 3, 4)]);
    rows.push(["", "Harga satuan pekerjaan (direct + overhead)", "", "", "", vadd(calc.total, AMT, nLines, nLines + 1)]);
    traces.push(`${code}: direct Rp${calc.direct.toLocaleString("id-ID")} (upah ${calc.upah.toLocaleString("id-ID")} + bahan ${calc.bahan.toLocaleString("id-ID")} + alat ${calc.alat.toLocaleString("id-ID")}), overhead Rp${calc.ohp.toLocaleString("id-ID")}, total Rp${calc.total.toLocaleString("id-ID")}.`);
    sections.push({
      title: `${code} — ${calc.a.name} (${calc.a.unit})`,
      columns: [col("Kode", "text"), col("Uraian Sumber Daya", "text"), col("Sat", "text"), col("Koefisien", "num"), col("Harga Efektif (Rp)", "money"), col("Jumlah (Rp)", "money")],
      rows,
    });
  }
  if (sections.length === 0) {
    const msg = codes.length
      ? "Seluruh kode AHSP terpakai tidak dikenal/kosong — rincian AHSP ditahan; perbaiki kode AHSP pada pekerjaan."
      : "Belum ada pekerjaan yang memakai AHSP — isi kode AHSP pada item RAB; laporan ditahan, bukan templat kosong.";
    return doc(ctx, "04", "AHSP", "Perencanaan",
      "Analisis harga satuan per kode AHSP terpakai: komponen, harga efektif, dan overhead.",
      [heldSection("Analisa Harga Satuan", msg)],
      { blockers: [...blockers, msg], traces, signRole: signRoleOf(p) });
  }
  return doc(ctx, "04", "AHSP", "Perencanaan",
    "Analisis harga satuan per kode AHSP terpakai: komponen, harga efektif, dan overhead.",
    sections,
    { blockers, traces, signRole: signRoleOf(p) });
};

// ---------- 05/06/07 Daftar harga ----------
const effOf = (p: Project, r: Resource): number => p.priceOv?.[r.id] ?? snapshotPriceOf(p, r.id) ?? r.price;
const effNoteOf = (p: Project, r: Resource): string =>
  p.priceOv?.[r.id] !== undefined ? "override proyek (priceOv)" : snapshotPriceOf(p, r.id) !== undefined ? "pin snapshot proyek" : "harga master";
function daftarHarga(kind: Resource["kind"], id: string, title: string, purpose: string): ReportBuilder {
  return (ctx) => {
    const { p } = ctx;
    const book = priceBook(p.info.priceBookId);
    const byId = new Map<string, Resource>();
    for (const r of projectResources(p)) if (r.kind === kind) byId.set(r.id, r); // custom proyek menimpa master (entri terakhir menang)
    const list = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
    const traces = [
      `Sumber: projectResources(p) filter kind=${kind} (master + customResources proyek).`,
      `Harga efektif daftar ini: priceOv proyek > pin snapshotProyek > harga master (r.price) apa adanya; buku harga proyek ${book.id} (${book.region} ${book.period}, sumber: ${book.source}, faktor ${book.factor}) dipakai compute() untuk harga satuan — faktor buku harga tidak dikalikan ulang di daftar ini.`,
    ];
    if (list.length === 0) {
      const msg = `Tidak ada sumber daya kind=${kind} pada master/proyek — lengkapi database sumber daya; laporan ditahan.`;
      return doc(ctx, id, title, "Perencanaan", purpose, [heldSection(title, msg)], { blockers: [msg], traces, signRole: signRoleOf(p) });
    }
    const rows: Cell[][] = list.map((r) => [r.id, r.name, r.unit, r.price, effOf(p, r), r.source || "—", effNoteOf(p, r)]);
    return doc(ctx, id, title, "Perencanaan", purpose,
      [{
        title,
        columns: [col("Kode", "text"), col("Uraian Sumber Daya", "text"), col("Sat", "text"), col("Harga Dasar Master (Rp)", "money"), col("Harga Efektif (Rp)", "money"), col("Sumber", "text"), col("Keterangan Harga", "text")],
        rows,
      }],
      { blockers: [], traces, signRole: signRoleOf(p) });
  };
}

// ---------- 08 Backup volume ----------
const fmtN = (n?: number): string => {
  const v = n ?? 0;
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
};
const volExpr = (r: VolRow): string => {
  const m: Record<string, number | undefined> = { n: r.n, P: r.p, L1: r.l, L2: r.l2, L: r.l, T: r.t, k: r.k };
  return VOL_KINDS[r.kind].expr.replace(/L1|L2|n|P|L|T|k/g, (t) => fmtN(m[t]));
};
const backupVolume: ReportBuilder = (ctx) => {
  const { p, c } = ctx;
  const items = itemRows(c);
  if (items.length === 0) {
    return doc(ctx, "08", "Backup data perhitungan volume", "Perencanaan",
      "Rincian perhitungan volume tiap pekerjaan dari baris vol domain/volume.",
      [heldSection("Backup Volume", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces: ["Sumber: itemRows(c) + WorkItem.vol via volRowValue (domain/volume)."], signRole: signRoleOf(p) });
  }
  const rows: Cell[][] = [];
  for (const r of items) {
    const vol = r.item.vol ?? [];
    rows.push([r.path, r.name, vol.length ? "" : "volume langsung (tanpa rincian)", r.volume, r.unit]);
    for (const v of vol) rows.push(["", v.ket || VOL_KINDS[v.kind].label, volExpr(v), volRowValue(v), ""]);
  }
  return doc(ctx, "08", "Backup data perhitungan volume", "Perencanaan",
    "Rincian perhitungan volume tiap pekerjaan dari baris vol domain/volume.",
    [{
      title: "Backup volume per pekerjaan (semua bab)",
      columns: [col("No", "text"), col("Uraian / Keterangan", "text"), col("Perhitungan", "text"), col("Hasil", "num"), col("Sat", "text")],
      rows,
    }],
    {
      blockers: errBlockers(c),
      traces: ["Baris rincian: volRowValue(VolRow) dari domain/volume.ts (VOL_KINDS); hasil item = volume compute() (volSum rincian bila ada, selain itu qty langsung apa adanya). Bentuk ekspresi meniru exprWith panel lama tanpa mengimpor panels."],
      signRole: signRoleOf(p),
    });
};

// ---------- 09 Rekap volume ----------
const rekapVolume: ReportBuilder = (ctx) => {
  const { c } = ctx;
  const items = itemRows(c);
  if (items.length === 0) {
    return doc(ctx, "09", "Rekap volume", "Perencanaan",
      "Total volume terkelompok per satuan (tidak menjumlahkan beda satuan).",
      [heldSection("Rekap Volume", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces: ["Sumber: groupSumUnitSafe(itemRows(c), unit, volume)."] });
  }
  const grouped = groupSumUnitSafe(items, (r) => r.unit, (r) => r.volume);
  const rows: Cell[][] = grouped.map((g) => [g.unit, g.total]);
  return doc(ctx, "09", "Rekap volume", "Perencanaan",
    "Total volume terkelompok per satuan (tidak menjumlahkan beda satuan).",
    [{
      title: "Rekap volume per satuan",
      note: "Volume beda satuan TIDAK dijumlahkan menjadi satu angka (aturan satuan Dokumen60).",
      columns: [col("Satuan", "text"), col("Total Volume", "num")],
      rows,
    }],
    {
      blockers: errBlockers(c),
      traces: ["Pengelompokan groupSumUnitSafe dari contract.ts atas itemRows(c).volume per unit pekerjaan (r.unit); satuan kosong tampil sebagai (tanpa satuan)."],
    });
};

// ---------- 10 Analisis biaya operasi alat ----------
const biayaAlat: ReportBuilder = (ctx) => {
  const { p, c } = ctx;
  const pc = ohpPct(p);
  const blockers: string[] = [
    "Rincian kepemilikan & pengoperasian alat per jam (ownership/operating cost: depresiasi, modal, bahan bakar, perawatan, operator per jam) TIDAK ada di model proyek/master — hanya tarif dasar alat per jam pada komponen AHSP. Petunjuk: susun rincian per jam dari data kepemilikan/sewa nyata di luar model lalu lengkapi pemodelan; tarif TIDAK dikarang di laporan ini.",
  ];
  const traces: string[] = ["Per pekerjaan: baris kind=alat dari ahspCalc(ahsp, ohpPct(p), p.priceOv, p).lines; kebutuhan = volume pekerjaan × koefisien alat; biaya = kebutuhan × harga efektif alat."];
  const rows: Cell[][] = [];
  let totalAlat = 0;
  for (const r of itemRows(c)) {
    const calc = ahspCalc(r.ahsp, pc, p.priceOv, p);
    if (r.ahsp && !calc) {
      blockers.push(`${r.path} ${r.name}: kode AHSP ${r.ahsp} tidak dikenal — kebutuhan alat pekerjaan ini ditahan.`);
      continue;
    }
    if (!calc) continue;
    for (const l of calc.lines) {
      if (l.r.kind !== "alat") continue;
      const need = r.volume * l.coef;
      const cost = need * l.effPrice;
      totalAlat += cost;
      rows.push([r.path, r.name, l.r.id, l.r.name, l.r.unit, r.volume, l.coef, pcell(need, 5, 6), l.effPrice, pcell(cost, 7, 8)]);
    }
  }
  if (rows.length === 0) {
    const msg = "Tidak ada komponen alat (kind=alat) pada AHSP pekerjaan terpakai — analisis biaya operasi alat ditahan; periksa kode AHSP pekerjaan.";
    return doc(ctx, "10", "Analisis biaya operasi alat", "Perencanaan",
      "Kebutuhan dan biaya alat per pekerjaan dari komponen AHSP kind=alat.",
      [heldSection("Analisis Biaya Operasi Alat", msg)],
      { blockers: [msg, ...blockers], traces });
  }
  return doc(ctx, "10", "Analisis biaya operasi alat", "Perencanaan",
    "Kebutuhan dan biaya alat per pekerjaan dari komponen AHSP kind=alat.",
    [{
      title: "Kebutuhan & biaya alat per pekerjaan (komponen AHSP kind=alat)",
      columns: [col("No", "text"), col("Pekerjaan", "text"), col("Kode Alat", "text"), col("Uraian Alat", "text"), col("Sat", "text"), col("Volume Pekerjaan", "num"), col("Koefisien Alat", "num"), col("Kebutuhan Alat", "num"), col("Harga Efektif (Rp)", "money"), col("Biaya Alat (Rp)", "money")],
      rows,
      foot: [padFoot("Total biaya alat (komponen AHSP)", scl(totalAlat, 9), 9, 10)],
    }],
    { blockers, traces });
};

// ---------- 11 Rincian SMKK ----------
const smkk: ReportBuilder = (ctx) => {
  const traces = [
    "Acuan: Permen PUPR 10/2021 Sistem Manajemen Keselamatan Konstruksi (dokumen SMKK: RKK, RMPK, program mutu, RKPPL, RMLLP; komponen biaya Lampiran K) dan Permen PUPR 8/2023 Pasal 22 (biaya SMKK sebagai pokok pekerjaan tersendiri, bukan biaya umum).",
    "Komponen biaya SMKK tidak dimodelkan pada types.ts (Project/ProjectInfo/WorkItem tidak memiliki medan SMKK/RKK/biaya keselamatan) — tidak ada templat biaya karangan yang dibuat.",
  ];
  const msg = "Rincian SMKK ditahan: model proyek tidak memiliki medan SMKK/RKK dan rincian biaya keselamatan konstruksi. Petunjuk: susun RKK/RMPK/RKPPL sesuai Permen PUPR 10/2021, rincikan komponen biayanya (Lampiran K), lalu lengkapi pemodelan medan SMKK pada proyek sebelum laporan ini diterbitkan.";
  return doc(ctx, "11", "Rincian SMKK", "Perencanaan",
    "Rincian biaya penerapan SMKK — ditahan karena model belum memiliki medan SMKK.",
    [heldSection("Rincian SMKK", msg)],
    { blockers: [msg], traces });
};

// ---------- 12 HPS ----------
const hps: ReportBuilder = (ctx) => {
  const { p, c, sum } = ctx;
  const traces = [
    "Sumber: summarize() — A (sum.a) sebelum pajak, X (sum.x) NONPPN, DPP (sum.dpp), PPN (sum.pajak = tarif × DPP), total akhir dan pembulatan ke bawah Rp1.000 (sum.bulat).",
    "Acuan penyusunan HPS: Peraturan LKPP No. 3 Tahun 2026 — definisi HPS Pasal 1 angka 22 (perkiraan harga barang/jasa oleh PPK yang memperhitungkan biaya tidak langsung, keuntungan, dan PPN) dan Lampiran II (penyusunan & penetapan HPS berdasar perkiraan biaya/RAB tahap perencanaan). Salinan teks acuan perlkpp3.txt tidak tersedia di salinan kerja ini; definisi mengikuti peta acuan Standar.md §2.2.",
  ];
  if (c.nItems === 0) {
    return doc(ctx, "12", "HPS", "Perencanaan",
      "Harga Perkiraan Sendiri: dasar, PPN, total, dan nilai dibulatkan dari summarize().",
      [heldSection("HPS", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces, terbilang: sum.bulat, signRole: signRoleOf(p) });
  }
  const VAL = 1;
  const rows: Cell[][] = [
    ["A. Jumlah harga sebelum pajak", sum.a],
    ["X. Pekerjaan tidak dikenakan pajak (NONPPN)", sum.x],
    ["Dasar pengenaan pajak (DPP = A − X)", vsub(sum.dpp, VAL, 0, 1)],
    [`PPN ${sum.ppnRate}% × DPP`, vpct(sum.pajak, VAL, 2, sum.ppnRate)],
    ["Total HPS sebelum pembulatan", vadd(sum.totalAkhir, VAL, 0, 3)],
    ["Dibulatkan", vround(sum.bulat, VAL, 4)],
    ["Pembulatan (koreksi)", vsub(sum.pembulatan, VAL, 5, 4)],
  ];
  return doc(ctx, "12", "HPS", "Perencanaan",
    "Harga Perkiraan Sendiri: dasar, PPN, total, dan nilai dibulatkan dari summarize().",
    [{ title: "Harga Perkiraan Sendiri (HPS)", columns: [col("Uraian", "text"), col("Nilai (Rp)", "money")], rows }],
    { blockers: errBlockers(c), traces, terbilang: sum.bulat, signRole: signRoleOf(p) });
};

// ---------- 13 Kertas kerja HPS ----------
const kertasKerja: ReportBuilder = (ctx) => {
  const { p, c, sum } = ctx;
  const pc = ohpPct(p);
  const items = itemRows(c);
  const traces = ["Per item: dasar HPS item = volume × harga satuan dasar (direct dari ahspCalc; item tanpa analisa memakai direct compute() dari harga langsung/(1+OHP%)). Jejak komponen upah/bahan/alat per kode pada seksi kedua."];
  if (items.length === 0) {
    return doc(ctx, "13", "Kertas kerja HPS", "Perencanaan",
      "Kertas kerja dasar HPS per item: volume × harga satuan dasar (direct AHSP).",
      [heldSection("Kertas Kerja HPS", EMPTY_MSG)],
      { blockers: [EMPTY_MSG], traces, terbilang: sum.bulat, signRole: signRoleOf(p) });
  }
  const blockers: string[] = [...errBlockers(c)];
  const DASAR = 6;
  const rows: Cell[][] = [];
  let totalDasar = 0;
  for (const r of items) {
    totalDasar += r.volume * r.direct;
    rows.push([r.path, r.ahsp || "—", r.name, r.unit, r.volume, r.direct, pcell(r.volume * r.direct, 4, 5)]);
    traces.push(`${r.path} ${r.name}: volume ${r.volume} ${r.unit} × direct Rp${r.direct.toLocaleString("id-ID")} (AHSP ${r.ahsp || "langsung"}) = Rp${(r.volume * r.direct).toLocaleString("id-ID")} (compute() row.direct${r.ahsp ? " = ahspCalc.direct" : ""}).`);
  }
  // Jejak komponen per kode AHSP terpakai.
  const compRows: Cell[][] = [];
  for (const code of [...new Set(items.map((r) => r.ahsp).filter(Boolean))].sort()) {
    const calc = ahspCalc(code, pc, p.priceOv, p);
    if (!calc) continue; // sudah ter-blocker via errBlockers compute()
    compRows.push([code, calc.a.name, calc.a.unit, calc.upah, calc.bahan, calc.alat, calc.direct]);
  }
  const foot: Cell[][] = [
    padFoot("Total dasar HPS (biaya langsung)", scl(totalDasar, DASAR), DASAR, 7),
    padFoot("A. Jumlah harga sebelum pajak", sum.a, DASAR, 7),
    padFoot("X. Pekerjaan tidak dikenakan pajak (NONPPN)", sum.x, DASAR, 7),
    padFoot("Dasar pengenaan pajak (DPP = A - X)", fsub(sum.dpp, DASAR, 1, 2), DASAR, 7),
    padFoot(`PPN ${sum.ppnRate}% x DPP`, fpct(sum.pajak, DASAR, 3, sum.ppnRate), DASAR, 7),
    padFoot("Total akhir", fadd(sum.totalAkhir, DASAR, 1, 4), DASAR, 7),
    padFoot("Dibulatkan", fround(sum.bulat, DASAR, 5), DASAR, 7),
    padFoot("Pembulatan (koreksi)", fsub(sum.pembulatan, DASAR, 6, 5), DASAR, 7),
    padFoot(`Overhead & profit ${pc}% (selisih jumlah sebelum pajak - dasar)`, fsub(sum.a - totalDasar, DASAR, 1, 0), DASAR, 7),
  ];
  return doc(ctx, "13", "Kertas kerja HPS", "Perencanaan",
    "Kertas kerja dasar HPS per item: volume × harga satuan dasar (direct AHSP).",
    [
      {
        title: "Kertas kerja HPS per item (volume × harga satuan dasar/direct)",
        columns: [col("No", "text"), col("Kode AHSP", "text"), col("Uraian", "text"), col("Satuan", "text"), col("Volume", "num"), col("Harga Satuan Dasar (direct, Rp)", "money"), col("Dasar HPS Item (Rp)", "money")],
        rows,
        foot,
      },
      ...(compRows.length ? [{
        title: "Jejak komponen harga satuan dasar per kode AHSP (direct)",
        columns: [col("Kode AHSP", "text"), col("Uraian AHSP", "text"), col("Satuan", "text"), col("Upah (direct, Rp)", "money"), col("Bahan (direct, Rp)", "money"), col("Alat (direct, Rp)", "money"), col("Direct (Rp)", "money")],
        rows: compRows,
      } satisfies Section] : []),
    ],
    { blockers, traces, terbilang: sum.bulat, signRole: signRoleOf(p) });
};

// ---------- 14 Rekap survei dan sumber harga ----------
const rekapSurvei: ReportBuilder = (ctx) => {
  const { p } = ctx;
  const book = priceBook(p.info.priceBookId);
  const snap = p.snapshotProyek;
  const blockers: string[] = [];
  if (!p.info.sumberHarga?.trim()) {
    blockers.push("Sumber harga proyek (Info Proyek.sumberHarga) kosong — isi sumber survei harga (mis. survei pasar/unit pelaksana) sebelum rekap survei diterbitkan; buku harga master tidak menggantikan pencatatan sumber proyek.");
  }
  const traces = [
    `Buku harga tersedia: PRICE_BOOKS master (faktor dipakai compute() untuk proyek tak terpin; proyek terpin memakai faktorSaatPin snapshot).`,
    `Buku dipakai proyek ini: ${book.id} — ${book.region}, ${book.period} (sumber: ${book.source}, faktor ${book.factor}).`,
    snap
      ? `Snapshot terpin: dataset ${snap.datasetId} versi ${snap.versiDatasetDipin} @ ${snap.dikunciPada} (hash ${snap.hashSnapshot}, ${snap.hargaEfektif.length} harga beku).`
      : "Snapshot proyek: belum dipin (harga mengikuti master × faktor buku harga terkini).",
  ];
  const sections: Section[] = [
    {
      title: "Buku harga tersedia (PRICE_BOOKS)",
      columns: [col("ID Buku Harga", "text"), col("Wilayah", "text"), col("Periode", "text"), col("Sumber", "text"), col("Faktor", "num"), col("Keterangan", "text")],
      rows: PRICE_BOOKS.map((b) => [b.id, b.region, b.period, b.source, b.factor, b.id === book.id ? "Dipakai proyek ini" : ""]),
    },
    {
      title: "Sumber harga & pin proyek",
      columns: [col("Uraian", "text"), col("Keterangan", "text")],
      rows: [
        ["Sumber harga tercatat (Info Proyek.sumberHarga)", p.info.sumberHarga?.trim() || "— belum diisi di Info Proyek —"],
        ["Buku harga dipakai", `${book.id} — ${book.region}, ${book.period} (faktor ${book.factor})`],
        ["Acuan proyek (Info Proyek.acuan)", p.info.acuan || "—"],
        ["Snapshot proyek terpin", snap ? `${snap.versiDatasetDipin} @ ${snap.dikunciPada} — hash ${snap.hashSnapshot} (${snap.hargaEfektif.length} harga beku)` : "— belum dipin —"],
      ],
    },
  ];
  if (snap) {
    sections.push({
      title: "Harga efektif beku snapshot proyek",
      columns: [col("Kode Sumber Daya", "text"), col("Satuan", "text"), col("Harga Dasar Saat Pin (Rp)", "money"), col("Faktor Saat Pin", "num"), col("Harga Efektif Beku (Rp)", "money"), col("Status Verifikasi Saat Pin", "text")],
      rows: snap.hargaEfektif.map((e) => [e.resourceId, e.satuan, e.hargaDasarSaatPin, e.faktorSaatPin, e.hargaEfektif, e.statusVerifikasiSaatPin]),
    });
  }
  return doc(ctx, "14", "Rekap survei dan sumber harga", "Perencanaan",
    "Rekap buku harga, sumber harga proyek, dan pin snapshot harga.",
    sections,
    { blockers, traces, signRole: signRoleOf(p) });
};

export const G1: Record<string, ReportBuilder> = {
  "01": rab,
  "02": rekapRab,
  "03": boq,
  "04": ahspReport,
  "05": daftarHarga("upah", "05", "Daftar harga upah", "Daftar harga sumber daya upah proyek beserta harga efektif dan sumbernya."),
  "06": daftarHarga("bahan", "06", "Daftar harga bahan", "Daftar harga sumber daya bahan proyek beserta harga efektif dan sumbernya."),
  "07": daftarHarga("alat", "07", "Daftar harga alat", "Daftar harga sumber daya alat proyek beserta harga efektif dan sumbernya."),
  "08": backupVolume,
  "09": rekapVolume,
  "10": biayaAlat,
  "11": smkk,
  "12": hps,
  "13": kertasKerja,
  "14": rekapSurvei,
};
