// Katalog kolom lembar RAB + utilitas salin/tempel/validasi impor (murni, dapat diuji terpisah).
import { AHSP_MAP, AHSP_LIST } from "@/data/master";
import { ahspCalc, ohpPct, type Computed, type Row } from "@/domain/compute";
import { isNonTaxable } from "@/domain/compute";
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
  { k: "no", t: "No", tip: "Nomor struktur (otomatis)", w: 62, editable: "none", def: true },
  { k: "wbs", t: "Kode WBS", tip: "Kode struktur pekerjaan", w: 78, editable: "none" },
  { k: "code", t: "Kode Pekerjaan", tip: "Kode pekerjaan bebas (opsional)", w: 96, editable: "cell" },
  { k: "name", t: "Uraian Pekerjaan", tip: "Uraian pekerjaan — Enter / F2 untuk mengubah", w: 360, editable: "cell", def: true },
  { k: "ahsp", t: "Kode AHSP", tip: "Kode analisa harga; satu kode boleh dipakai di banyak pekerjaan", w: 88, editable: "cell", def: true },
  { k: "unit", t: "Sat", tip: "Satuan", w: 48, editable: "cell", def: true },
  { k: "vol", t: "Volume", tip: "Volume: input langsung, rumus (=…), atau dari Rincian Volume", w: 108, num: true, editable: "cell", def: true },
  { k: "price", t: "Harga Satuan (Rp)", tip: "Harga satuan: dari AHSP atau harga langsung", w: 150, num: true, editable: "cell", def: true },
  { k: "total", t: "Jumlah Harga (Rp)", tip: "Volume × harga satuan", w: 152, num: true, editable: "none", def: true },
  { k: "bobot", t: "Bobot", tip: "% terhadap total pekerjaan", w: 64, num: true, editable: "none", def: true },
  { k: "vsource", t: "Sumber Volume", tip: "Input langsung / Rincian / Model BIM", w: 96, editable: "none" },
  { k: "psource", t: "Sumber Harga", tip: "AHSP / Harga langsung", w: 84, editable: "none" },
  { k: "status", t: "Validasi", tip: "Status pemeriksaan data", w: 54, editable: "none" },
  { k: "tax", t: "Status Pajak", tip: "PPN, atau NONPPN bila uraian memuat token NONPPN", w: 66, editable: "none" },
  { k: "loc", t: "Lokasi", tip: "Lokasi pekerjaan (opsional)", w: 96, editable: "cell" },
  { k: "level", t: "Level", tip: "Tingkat hierarki (bab = 0)", w: 46, num: true, editable: "none" },
  { k: "note", t: "Catatan", tip: "Cuplikan catatan pekerjaan", w: 150, editable: "none" },
  { k: "cat", t: "Kategori", tip: "Kategori bebas (opsional)", w: 110, editable: "cell" },
];
export const COL_MAP = new Map(ALL_COLS.map((c) => [c.k, c]));
export const EDITABLE_COLS = new Set(ALL_COLS.filter((c) => c.editable === "cell").map((c) => c.k));

/** Nilai mentah sel untuk salin/formula — nilai presisi, bukan tampilan. */
export function cellRaw(r: Row, col: string, p: Project): string {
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
      const it = r.item;
      if (it.vol?.length) return String(r.volume).replace(".", ",");
      return it.qtyExpr ?? String(it.qty ?? 0).replace(".", ",");
    }
    case "price": {
      const it = r.item;
      if (r.ahsp) return String(it.ahsp);
      return it.priceExpr ?? String(it.price ?? 0).replace(".", ",");
    }
    case "total":
      return String(r.total).replace(".", ",");
    case "bobot":
      return "";
    case "vsource":
      return r.src === "bim" ? "Model BIM" : r.src === "rinci" ? "Rincian Volume" : "Input langsung";
    case "psource":
      return r.ahsp ? "AHSP" : r.price ? "Harga langsung" : "";
    case "tax":
      return isNonTaxable(r.item.name) ? "NONPPN" : "PPN";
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

/** Nilai yang ditampilkan pengguna (read-only view). */
export function cellDisplay(r: Row, col: string, p: Project, total: number): string {
  switch (col) {
    case "vol":
      return fmt(r.volume, 2);
    case "price":
      return fmt(r.price, 2);
    case "total":
      return fmt(r.total, 2);
    case "bobot":
      return total > 0 ? fmt((r.total / total) * 100, 2) : "";
    default:
      return cellRaw(r, col, p);
  }
}

export const cellPrecision = (r: Row, col: string) => (col === "vol" ? r.volume : col === "price" ? r.price : col === "total" ? r.total : null);

/** TSV dari seleksi (bounding box yang mencakup semua kotak terpilih). */
export function selToTSV(rows: Row[], visIndex: Map<string, number>, sel: GridSel, p: Project, cols: string[]): string {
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
    lines.push(cs.map((c) => cellRaw(r, c, p)).join("\t"));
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
    base.ahsp = c4.toUpperCase().replace(/\s+/g, "");
    if (!base.name && (base.volRaw || base.priceRaw)) {
      base.reason.push("Uraian kosong padahal nilai terisi");
    }
    if (base.volRaw) {
      const v = parseNumeric(base.volRaw);
      if (v.ok) base.vol = v.value;
      else {
        base.volErr = v.error ? v.message : "tidak valid";
        base.reason.push(`Volume "${base.volRaw}" tidak valid`);
      }
    }
    if (base.priceRaw) {
      const v = parseNumeric(base.priceRaw);
      if (v.ok) base.price = v.value;
      else {
        base.priceErr = v.error ? v.message : "tidak valid";
        base.reason.push(`Harga "${base.priceRaw}" tidak valid`);
      }
    }
    if (base.ahsp && !AHSP_MAP.has(base.ahsp)) {
      base.ahspUnknown = true;
      base.reason.push(`Kode AHSP "${base.ahsp}" tidak ada di database (tetap diterapkan bila diminta)`);
    }
    const hasHard = !!base.volErr || !!base.priceErr || (!base.name && base.vol !== null) || (!base.name && base.price !== null);
    if (hasHard) {
      base.status = "error";
      // skip SENGAJA false: baris bermasalah tidak boleh diam-diam dilewati.
      // Pengguna wajib memperbaikinya atau mencentang "Lewati" secara eksplisit
      // (per baris atau lewat "Lewati semua baris bermasalah") sebelum tombol Terapkan aktif.
      base.skip = false;
      nError++;
    } else if (base.reason.length) {
      base.status = "warn";
      nWarn++;
    } else {
      base.status = "ok";
      nOk++;
    }
    rows.push(base);
  });
  return { id, rows, nError, nWarn, nOk, nEmpty, notes };
}

/** Estimasi HSP unit dari analisa (untuk tampilan picker). */
export const ahspPrice = (code: string, ohpPctValue: number) => ahspCalc(code, ohpPctValue)?.total ?? 0;
export { AHSP_LIST };
