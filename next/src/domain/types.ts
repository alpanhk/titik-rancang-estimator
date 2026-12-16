// Tipe domain bersama. Tidak bergantung pada UI, sehingga dapat dipetakan ke mesin bisnis R17 (Rust) pada putaran berikutnya.

export type VolKind = "n" | "p" | "pl" | "plt" | "trap" | "keliling" | "sisi2" | "balok3" | "faktor";
export type Measure = "beton" | "bekisting" | "besi";

export interface VolRow {
  id: string;
  ket: string;
  kind: VolKind;
  n: number;
  p?: number;
  l?: number;
  l2?: number;
  t?: number;
  k?: number;
  src?: "bim";
}

export interface ElFilter {
  cat: string;
  type?: string;
  level?: string;
}

export interface WorkItem {
  /** ID internal stabil (B01) — terpisah dari nomor struktur dan kode AHSP. */
  id: string;
  level: number;
  type: "group" | "item";
  name: string;
  unit?: string;
  /** Kode AHSP; boleh dipakai berulang pada banyak pekerjaan. */
  ahsp?: string;
  /** Harga satuan langsung bila tanpa analisa (B04). */
  price?: number;
  /** Rumus harga satuan bila diisi dengan "=…" (mis. "=2*15000"). Nilai presisi tetap ada di price. */
  priceExpr?: string;
  /** Volume input langsung bila tanpa rincian. */
  qty?: number;
  /** Rumus volume bila diisi dengan "=…". Nilai presisi tetap ada di qty. */
  qtyExpr?: string;
  /** Kode pekerjaan bebas (opsional) — identitas tampilan terpisah dari ID internal. */
  code?: string;
  /** Lokasi pekerjaan (opsional). */
  loc?: string;
  /** Kategori bebas (opsional). */
  cat?: string;
  vol?: VolRow[];
  el?: ElFilter;
  measure?: Measure;
}

export interface ProjectInfo {
  /** Versi skema data proyek; 1 = Putaran 1, 2 = Putaran 2 (kode pekerjaan, rumus tersimpan, pajak per proyek). */
  schema?: number;
  name: string;
  lokasi: string;
  tahun: number;
  pemilik: string;
  sumberHarga: string;
  acuan: string;
  overhead: number;
  profit: number;
  ppn: number;
  durasi: number;
  minggu: number;
  luas: number;
  lantai: number;
  /** Buku harga wilayah/periode yang dipilih proyek. */
  priceBookId?: string;
}

export interface Project {
  id: string;
  info: ProjectInfo;
  items: WorkItem[];
  notes: Record<string, string>;
  sched: Record<string, { start: number; dur: number }>;
  prog: Record<string, number>;
  act: Record<string, number>;
  hasModel: boolean;
  sample?: boolean;
  /** Penyesuaian harga dasar khusus proyek (menimpa master). Masuk transaksi undo. */
  priceOv?: Record<string, number>;
  customResources?: Resource[];
  customAhsp?: Ahsp[];
  bbs?: BbsRow[];
  bim?: BimState;
  schedule?: ScheduleState;
  commercial?: CommercialState;
}

export interface BbsRow {
  id: string; itemId: string; mark: string; diameter: number; shape: string;
  a: number; b: number; c: number; hook: number; lap: number; qty: number;
}
export interface ModelElement {
  id: number; cat: string; type: string; level: string; mark: string;
  x: number; y: number; z: number; dx: number; dy: number; dz: number; b: number; h: number; len: number;
  globalId?: string; material?: string;
}
export interface BimRuleOverride { id: string; enabled?: boolean; ahsp?: string; steelRatio?: number }
export interface BimState {
  source: "simulated" | "revit-json" | "ifc-step";
  revision: number; fileName?: string; elements?: ModelElement[]; rules?: BimRuleOverride[];
  snapshot?: { revision: number; signatures: Record<string, string>; takenAt: number };
  ifcEntities?: { id: string; type: string; name: string }[];
  lastSync?: number;
}
export type DepType = "FS" | "SS" | "FF" | "SF";
export interface Dependency { id: string; from: string; to: string; type: DepType; lag: number }
export interface ScheduleState {
  calendar?: { startDate: string; workdays: number[]; holidays: string[] };
  dependencies?: Dependency[];
  crew?: Record<string, number>;
  baseline?: { createdAt: number; total: number; sched: Record<string, {start:number;dur:number}>; prog: Record<string, number> };
}
export interface ActualEntry { id:string; week:number; activityId:string; category:string; amount:number; note:string }
export interface OpnameEntry { id:string; week:number; activityId:string; pct:number; note:string }
export interface TermEntry { id:string; name:string; week:number; gross:number; retention:number; downPayment:number; previous:number; net:number }
export interface PaymentEntry { id:string; week:number; termId:string; amount:number; note:string }
export interface CommercialState {
  retentionPct?: number; downPaymentPct?: number; actualEntries?: ActualEntry[]; opname?: OpnameEntry[];
  terms?: TermEntry[]; payments?: PaymentEntry[];
}

export interface Resource {
  id: string;
  kind: "upah" | "bahan" | "alat";
  name: string;
  unit: string;
  price: number;
}

export interface Ahsp {
  code: string;
  name: string;
  unit: string;
  comps: [string, number][];
}

export interface LogEntry {
  t: number;
  pid: string;
  label: string;
  itemId?: string;
}
