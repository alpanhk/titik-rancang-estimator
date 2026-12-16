// Rumus volume. Setiap baris rincian dihitung dari parameter sumbernya — tidak ada angka turunan dari total akhir.
import type { VolKind, VolRow } from "./types";

export type VolField = "p" | "l" | "l2" | "t" | "k";
const v = (x?: number) => (typeof x === "number" && isFinite(x) ? x : 0);

export const VOL_KINDS: Record<VolKind, { label: string; expr: string; f: VolField[]; fn: (r: VolRow) => number }> = {
  n: { label: "Jumlah (unit / titik / ls)", expr: "n", f: [], fn: (r) => v(r.n) },
  p: { label: "Panjang", expr: "n × P", f: ["p"], fn: (r) => v(r.n) * v(r.p) },
  pl: { label: "Luas (P × L)", expr: "n × P × L", f: ["p", "l"], fn: (r) => v(r.n) * v(r.p) * v(r.l) },
  plt: { label: "Volume (P × L × T)", expr: "n × P × L × T", f: ["p", "l", "t"], fn: (r) => v(r.n) * v(r.p) * v(r.l) * v(r.t) },
  trap: {
    label: "Galian trapesium",
    expr: "n × P × ((L1 + L2) / 2) × T",
    f: ["p", "l", "l2", "t"],
    fn: (r) => v(r.n) * v(r.p) * ((v(r.l) + v(r.l2)) / 2) * v(r.t),
  },
  keliling: { label: "Selimut keliling (bekisting kolom/footplat)", expr: "n × 2 × (L + T) × P", f: ["p", "l", "t"], fn: (r) => v(r.n) * 2 * (v(r.l) + v(r.t)) * v(r.p) },
  sisi2: { label: "Dua sisi (bekisting sloof)", expr: "n × 2 × T × P", f: ["p", "t"], fn: (r) => v(r.n) * 2 * v(r.t) * v(r.p) },
  balok3: { label: "Tiga sisi (bekisting balok)", expr: "n × (L + 2 × T) × P", f: ["p", "l", "t"], fn: (r) => v(r.n) * (v(r.l) + 2 * v(r.t)) * v(r.p) },
  faktor: { label: "Volume × faktor (mis. rasio besi kg/m³)", expr: "n × P × L × T × k", f: ["p", "l", "t", "k"], fn: (r) => v(r.n) * v(r.p) * v(r.l) * v(r.t) * v(r.k) },
};

export const FIELD_LABEL: Record<VolField, string> = { p: "P", l: "L", l2: "L2", t: "T", k: "k" };
export const volRowValue = (r: VolRow) => VOL_KINDS[r.kind].fn(r);
export const volSum = (rows: VolRow[]) => rows.reduce((s, r) => s + volRowValue(r), 0);
