// Katalog kolom lembar RAB + utilitas salin/tempel/validasi impor (murni, dapat diuji terpisah).
import { AHSP_MAP, AHSP_LIST } from "@/data/master";
import { ahspCalc, ohpPct, type Computed, type Row } from "@/domain/compute";
import { exportTaxMarker } from "./exportFiles";
import { fmt } from "@/core/format";
import { parseNumeric } from "@/domain/formula";
import type { Project } from "@/domain/types";

export type CellBox = { r0: number; c0: number; r1: number; c1: number };
export interface CellRef {
  id: string;
  col: string;
}
export interface SelBox {
  a: CellRef;
  b: CellRef;
}
export interface GridSel {
  boxes: SelBox[];
  active: CellRef;
}

export interface ColDef {
  k: string;
  t: string;
  tip?: string;
  w: number;
  num?: boolean;
  editable: "cell" | "none" | "append";
  /** Tampilkan di mode default */
  def?: boolean;
  /** Seleksi sel penuh (untuk delete/isi) hanya di kolom yang bisa diedit */
}

/** Urutan kolom bawaan; kolom di luar daftar tidak pernah tersedia. */
export const ALL_COLS: ColDef[] = [
  { k: "no", t: "No", tip: "Nomor struktur (otomatis)", w: 58, editable: "none", def: true },
  { k: "wbs", t: "Kode WBS", tip: "Kode struktur pekerjaan", w: 78, editable: "none" },
  { k: "code", t: "Kode Pekerjaan", tip: "Kode pekerjaan bebas (opsional)", w: 96, editable: "cell" },
  { k: "name", t: "Uraian Pekerjaan", tip: "Uraian pekerjaan — Enter / F2 untuk mengubah", w: 320, editable: "cell", def: true },
  { k: "ahsp", t: "Kode AHSP", tip: "Kode analisa harga; satu kode boleh dipakai di banyak pekerjaan", w: 84, editable: "cell", def: true },
  { k: "unit", t: "Sat", tip: "Satuan", w: 48, editable: "cell", def: true },
  { k: "vol", t: "Volume", tip: "Volume: input langsung, rumus (=…), atau dari Rincian Volume", w: 104, num: true, editable: "cell", def: true },
  { k: "price", t: "Harga Satuan (Rp)", tip: "Harga satuan: dari AHSP atau harga langsung", w: 138, num: true, editable: "cell", def: true },
  { k: "total", t: "Jumlah Harga (Rp)", tip: "Volume × harga satuan", w: 146, num: true, editable: "none", def: true },
  { k: "bobot", t: "Bobot", tip: "% terhadap total pekerjaan", w: 62, num: true, editable: "none", def: true },
  { k: "vsource", t: "Sumber Volume", tip: "Input langsung / Rincian / Model BIM", w: 96, editable: "none" },
  { k: "psource", t: "Sumber Harga", tip: "AHSP / Harga langsung", w: 84, editable: "none" },
  { k: "status", t: "Validasi", tip: "Status pemeriksaan data", w: 54, editable: "none" },
  { k: "tax", t: "Status Pajak", tip: "PPN, atau NONPPN bila Item.source memuat token persis [NONPPN]", w: 66, editable: "none" },
  { k: "loc", t: "Lokasi", tip: "Lokasi pekerjaan (opsional)", w: 96, editable: "cell" },
  { k: "level", t: "Level", tip: "Tingkat hierarki (bab = 0)", w: 46, num: true, editable: "none" },
  { k: "note", t: "Catatan", tip: "Cuplikan catatan pekerjaan", w: 150, editable: "none" },
  { k: "cat", t: "Kategori", tip: "Kategori bebas (opsional)", w: 110, editable: "cell" },
];
export const COL_MAP = new Map(ALL_COLS.map((c) => [c.k, c]));
export const EDITABLE_COLS = new Set(ALL_COLS.filter((c) => c.editable === "cell").map((c) => c.k));

/** Nilai kanonis per baris dari respons versioned (L95): bila vmap diberikan, salin/tempel grid memakai angka kanonis yang sama dengan tampilan, bukan legacy. */
export interface CellVerValue { qty: number; hsp: number; amount: number }

/** Nilai mentah sel untuk salin/formula — nilai presisi, bukan tampilan. */
export function cellRaw(r: Row, col: string, p: Project, vmap?: Map<string, CellVerValue>): string {
  const ver = vmap?.get(r.id);
  switch (col) {
    case "no":
      return r.no;
    case "wbs":
      return r.path;
    case "code":
      return r.item.code ?? "";
    case "name":
      return r.name;
    case "ahsp":
      return r.ahsp;
    case "unit":
      return r.unit;
    case "vol": {
      if (r.type === "group") return "";
      if (ver) return String(ver.qty).replace(".", ",");
      const it = r.item;
      if (it.vol?.length) return String(r.volume).replace(".", ",");
      return it.qtyExpr ?? String(it.qty ?? 0).replace(".", ",");
    }
    case "price": {
      if (r.type === "group") return "";
      if (ver) return String(Math.round(ver.hsp * 100) / 100).replace(".", ",");
      const it = r.item;
      if (r.ahsp) return String(Math.round(r.price * 100) / 100).replace(".", ",");
      return it.priceExpr ?? (it.price === undefined ? "" : String(it.price).replace(".", ","));
    }
    case "total":
      return String(ver ? ver.amount : r.total).replace(".", ",");
    case "bobot":
      return "";
    case "vsource":
      return r.src === "bim" ? "Model BIM" : r.src === "rinci" ? "Rincian Volume" : "Input langsung";
    case "psource":
      return r.ahsp ? "AHSP" : r.price ? "Harga langsung" : "";
    case "tax":
      return exportTaxMarker(r.item);
    case "loc":
      return r.item.loc ?? "";
    case "level":
      return String(r.level);
    case "note":
      return p.notes?.[r.id] ?? "";
    case "cat":
      return r.item.cat ?? "";
    default:
      return "";
  }
}

/** Nilai yang ditampilkan pengguna (read-only view). Dengan vmap (L95), angka dari baris kanonis. */
export function cellDisplay(r: Row, col: string, p: Project, total: number, vmap?: Map<string, CellVerValue>): string {
  const ver = vmap?.get(r.id);
  switch (col) {
    case "vol":
      return fmt(ver ? ver.qty : r.volume, 2);
    case "price":
      return fmt(ver ? ver.hsp : r.price, 2);
    case "total":
      return fmt(ver ? ver.amount : r.total, 2);
    case "bobot":
      return total > 0 ? fmt(((ver ? ver.amount : r.total) / total) * 100, 2) : "";
    default:
      return cellRaw(r, col, p, vmap);
  }
}

export const cellPrecision = (r: Row, col: string) => (col === "vol" ? r.volume : col === "price" ? r.price : col === "total" ? r.total : null);

/** TSV dari seleksi (bounding box yang mencakup semua kotak terpilih). */
export function selToTSV(rows: Row[], visIndex: Map<string, number>, sel: GridSel, p: Project, cols: string[], vmap?: Map<string, CellVerValue>): string {
  let minR = Infinity;
  let maxR = -1;
  const colSet = new Set<string>();
  for (const b of sel.boxes) {
    const i0 = visIndex.get(b.a.id);
    const i1 = visIndex.get(b.b.id);
    if (i0 === undefined || i1 === undefined) continue;
    minR = Math.min(minR, i0, i1);
    maxR = Math.max(maxR, i0, i1);
    const ci0 = cols.indexOf(b.a.col);
    const ci1 = cols.indexOf(b.b.col);
    const cMin = Math.min(ci0, ci1);
    const cMax = Math.max(ci0, ci1);
    for (let i = cMin; i <= cMax; i++) colSet.add(cols[i]);
  }
  if (!isFinite(minR)) return "";
  const cs = cols.filter((c) => colSet.has(c));
  const lines: string[] = [];
  for (let i = minR; i <= maxR; i++) {
    const r = rows[i];
    if (!r) continue;
    lines.push(cs.map((c) => cellRaw(r, c, p, vmap)).join("\t"));
  }
  return lines.join("\n");
}

// ---------- Analisis tempelan dari Excel ----------
export type RowStatus = "ok" | "warn" | "error" | "empty";
export interface PasteCell {
  /** index kolom sumber (0=uraian, 1=satuan, 2=volume, 3=harga, 4=AHSP) */
  col: number;
  raw: string;
}
export interface PasteRow {
  n: number; // nomor baris sumber (1-based)
  status: RowStatus;
  name: string;
  unit: string;
  volRaw: string;
  vol: number | null;
  volErr?: string;
  priceRaw: string;
  price: number | null;
  priceErr?: string;
  ahsp: string;
  ahspUnknown: boolean;
  skip: boolean;
  reason: string[];
}

export interface PasteAnalysis {
  /** Identitas unik setiap hasil analisis — komponen pratinjau membedakan tempelan baru dari yang lama (termasuk yang sudah dibatalkan) berdasarkan identitas ini/objeknya, BUKAN jumlah baris atau hitungan status. */
  id: string;
  rows: PasteRow[];
  nError: number;
  nWarn: number;
  nOk: number;
  nEmpty: number;
  /** kolom tempelan melebar ke kkolom yang tidak dikenal — hanya dipakai untuk informasi */
  notes: string[];
}

/** Parse angka harga tempelan Excel: mendukung awalan opsional "Rp" / "Rp.". */
export function parsePastePrice(raw: string) {
  const cleaned = raw.trim().replace(/^rp\.?\s*/i, "");
  return parseNumeric(cleaned);
}

/** Evaluasi ulang status dan daftar alasan satu baris pratinjau tempel (dipakai saat impor & saat pengguna menyunting baris). */
export function recheckPasteRow(r: PasteRow): PasteRow {
  const out: PasteRow = { ...r, ahsp: r.ahsp.toUpperCase().replace(/\s+/g, ""), reason: [] };
  if (out.status === "empty" && !out.name.trim() && !out.unit.trim() && !out.volRaw.trim() && !out.priceRaw.trim() && !out.ahsp) {
    out.reason = r.reason.filter((m) => /header/i.test(m));
    return out;
  }
  out.vol = null;
  out.volErr = undefined;
  out.price = null;
  out.priceErr = undefined;
  out.ahspUnknown = false;
  if (!out.name.trim() && (out.volRaw.trim() || out.priceRaw.trim())) {
    out.reason.push("Uraian kosong padahal nilai terisi");
  }
  if (out.volRaw.trim()) {
    const v = parseNumeric(out.volRaw);
    if (v.ok) out.vol = v.value;
    else {
      out.volErr = v.error ? v.message : "tidak valid";
      out.reason.push(`Volume "${out.volRaw}" tidak valid`);
    }
  }
  if (out.priceRaw.trim()) {
    const v = parsePastePrice(out.priceRaw);
    if (v.ok) out.price = v.value;
    else {
      out.priceErr = v.error ? v.message : "tidak valid";
      out.reason.push(`Harga "${out.priceRaw}" tidak valid`);
    }
  }
  if (out.ahsp && !AHSP_MAP.has(out.ahsp)) {
    out.ahspUnknown = true;
    out.reason.push(`Kode AHSP "${out.ahsp}" tidak ada di database (tetap diterapkan bila diminta)`);
  }
  const hasHard = !!out.volErr || !!out.priceErr || (!out.name.trim() && (out.vol !== null || out.price !== null));
  out.status = hasHard ? "error" : out.reason.length ? "warn" : "ok";
  return out;
}

// catatan: kolom 4 (kalau ada) dianggap kode AHSP
let pasteSeq = 0;
export function analyzePaste(text: string): PasteAnalysis {
  const id = `paste-${++pasteSeq}-${Date.now().toString(36)}`;
  const lines = text.split(/\r?\n/);
  const rows: PasteRow[] = [];
  const notes: string[] = [];
  let nError = 0;
  let nWarn = 0;
  let nOk = 0;
  let nEmpty = 0;
  lines.forEach((line) => {
    const rawTokens = line.split("\t").map((t) => t.trim());
    const toks = [...rawTokens];
    while (toks.length && toks[toks.length - 1] === "") toks.pop();
    const filled = toks.filter(Boolean);
    const base: PasteRow = { n: rows.length + 1, status: "ok", name: "", unit: "", volRaw: "", vol: null, priceRaw: "", price: null, ahsp: "", ahspUnknown: false, skip: false, reason: [] };
    if (!filled.length) {
      base.status = "empty";
      base.skip = true;
      rows.push(base);
      nEmpty++;
      return;
    }
    const [c0 = "", c1 = "", c2 = "", c3 = "", c4 = ""] = toks;
    // Heuristik: baris header
    if (/^(uraian|pekerjaan|deskripsi|lanjutan|no\.?|no$|nama)/i.test(filled[0]) && /^(sat|satuan|vol|volume|harga|jumlah)/i.test(filled[1] ?? "")) {
      base.status = "empty";
      base.skip = true;
      base.reason.push("Baris header terdeteksi — dilewati otomatis");
      rows.push(base);
      notes.push(`Baris ${base.n}: header dilewati`);
      nEmpty++;
      return;
    }
    base.name = c0;
    base.unit = c1;
    base.volRaw = c2;
    base.priceRaw = c3;
    base.ahsp = c4;
    const checked = recheckPasteRow(base);
    if (checked.status === "error") {
      // skip SENGAJA false: baris bermasalah tidak boleh diam-diam dilewati.
      // Pengguna wajib memperbaikinya atau mencentang "Lewati" secara eksplisit
      // (per baris atau lewat "Lewati semua baris bermasalah") sebelum tombol Terapkan aktif.
      checked.skip = false;
      nError++;
    } else if (checked.status === "warn") {
      nWarn++;
    } else {
      nOk++;
    }
    rows.push(checked);
  });
  return { id, rows, nError, nWarn, nOk, nEmpty, notes };
}

/** Estimasi HSP unit dari analisa (untuk tampilan picker). */
export const ahspPrice = (code: string, ohpPctValue: number) => ahspCalc(code, ohpPctValue)?.total ?? 0;
export { AHSP_LIST };
