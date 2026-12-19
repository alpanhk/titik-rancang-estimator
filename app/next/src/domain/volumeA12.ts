// A12 (P12) — jembatan integrasi volume untuk `compute`.
//
// Evaluator tabel murni untuk worksheet, RAB, dan laporan. Tidak impor store.
import type { Project, VolRow, VolumeCell, VolumeColumn, VolumeTable, WorkItem } from "./types";
import { activeVolumeTable, tableOutputColumn, VOLUME_ISSUE_CODES, type VolumeIssue } from "./volumeP1";
import { evaluateFormulaSet, evaluateTableCell, type FormulaContext, type FormulaSetEntry } from "./volumeP3";
import { buildRefGraph, resolveRefValue, type RefGraph } from "./volumeP4";

function columnLetter(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Alamat A1 dari indeks kolom 0-based dan baris 1-based (sama dengan volumeP2.cellAddress). */
export function cellAddressA12(colIndex: number, rowNumber: number): string {
  return `${columnLetter(colIndex)}${Math.max(1, Math.floor(rowNumber))}`;
}

export function formulaColumnOrder(t: VolumeTable): (string | null)[] {
  if (!t.formulaColumnOrder) return t.columns.map((col) => col.id);
  const ids = new Set(t.columns.map((col) => col.id));
  const slots = t.formulaColumnOrder.map((id) => id !== null && ids.delete(id) ? id : null);
  return [...slots, ...ids];
}

/**
 * Huruf kolom A1 yang slotnya kosong karena kolomnya dihapus permanen.
 * Dipakai evaluator agar rujukan ke alamat itu menjadi galat eksplisit,
 * bukan "sel kosong" yang samar.
 */
export function deletedFormulaColumns(t: VolumeTable): Set<string> {
  const out = new Set<string>();
  formulaColumnOrder(t).forEach((id, ci) => {
    if (id === null) out.add(columnLetter(ci));
  });
  return out;
}

const paramKey = (name: string): string => name.trim().replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");

/**
 * Kolom dalam urutan ALAMAT logis (bukan urutan tampilan). Dipakai saat
 * membangun parameter/alias agar nama kolom ganda selalu diselesaikan ke
 * kolom yang sama, berapa pun urutan tampilannya.
 */
function logicalColumns(t: VolumeTable): VolumeColumn[] {
  const byId = new Map(t.columns.map((c) => [c.id, c]));
  const out: VolumeColumn[] = [];
  for (const id of formulaColumnOrder(t)) {
    const c = id ? byId.get(id) : undefined;
    if (c) out.push(c);
  }
  return out;
}

/**
 * Konteks rumus satu baris worksheet (cermin `volumeP2.tableFormulaContext`):
 * sel A1 semua baris dari nilai cache + parameter bernama kolom baris ini.
 */
export function tableFormulaContextA12(t: VolumeTable, rowIndex: number): FormulaContext {
  const cells = new Map<string, number | string>();
  const params: Record<string, number> = {};
  const slots = new Map(formulaColumnOrder(t).map((id, ci) => [id, ci]));
  for (let ri = 0; ri < t.rows.length; ri++) {
    const row = t.rows[ri];
    for (const col of logicalColumns(t)) {
      const ci = slots.get(col.id)!;
      const cell = row.cells[col.id];
      const v = cell?.value;
      if (typeof v === "number" && Number.isFinite(v)) cells.set(cellAddressA12(ci, ri + 1), v);
      else if (typeof v === "string") cells.set(cellAddressA12(ci, ri + 1), v);
      if (ri === rowIndex && typeof v === "number" && Number.isFinite(v)) {
        const k = paramKey(col.name);
        if (k) params[k] = v;
        params[col.id] = v;
      }
    }
  }
  return { cells, params, deletedColumns: deletedFormulaColumns(t), decimalComma: true };
}

export interface EvaluatedTableA12 {
  rows: { rowId: string; cells: Record<string, VolumeCell>; issues: VolumeIssue[] }[];
  output: { columnId?: string; name?: string; value: number; filled: number };
  issues: VolumeIssue[];
}

/**
 * Evaluasi seluruh sel tabel memakai mesin A3 (cermin `volumeP2.evaluateTable`).
 * Resolusi dependensi mengikuti alamat logis, bukan urutan tampilan.
 * Nilai cache tersimpan tidak ditimpa.
 */
export function evaluateTableA12(t: VolumeTable): EvaluatedTableA12 {
  const rows: EvaluatedTableA12["rows"] = [];
  const issues: VolumeIssue[] = [];
  const outCol = tableOutputColumn(t);
  const slots = new Map(formulaColumnOrder(t).map((id, ci) => [id, ci]));
  const address = (col: VolumeColumn, ri: number) => cellAddressA12(slots.get(col.id)!, ri + 1);
  const entries: FormulaSetEntry[] = [];
  const baseCells = new Map<string, number | string>();
  const isCalculated = (col: VolumeColumn) => ["formula", "number", "percent", "unit"].includes(col.type);
  t.rows.forEach((row, ri) => {
    const aliases = new Map<string, string>();
    for (const col of logicalColumns(t)) {
      const cell = row.cells[col.id];
      if (!cell) continue;
      const key = address(col, ri);
      if (isCalculated(col) && cell.raw?.trim()) entries.push({ key, expr: cell.raw, aliases });
      else {
        const value = evaluateTableCell(cell, col).value;
        if (typeof value === "number" || typeof value === "string") baseCells.set(key, value);
      }
      if ((isCalculated(col) && cell.raw?.trim()) || typeof cell.value === "number") {
        const label = paramKey(col.name);
        if (label) aliases.set(label.toUpperCase(), key);
        aliases.set(col.id.toUpperCase(), key);
      }
    }
  });
  const evaluated = evaluateFormulaSet(entries, { cells: baseCells, deletedColumns: deletedFormulaColumns(t), decimalComma: true });
  let total = 0;
  let filled = 0;
  t.rows.forEach((row, ri) => {
    const cells: Record<string, VolumeCell> = {};
    const rowIssues: VolumeIssue[] = [];
    t.columns.forEach((col) => {
      const cell = row.cells[col.id];
      if (!cell) return;
      const ev = evaluateTableCell(cell, col, {}, evaluated.results.get(address(col, ri)));
      cells[col.id] = ev;
      if (ev.status === "error") rowIssues.push({ code: VOLUME_ISSUE_CODES.CELL, sev: "error", msg: `${col.name}: ${ev.msg ?? "nilai tidak sah"}`, rowId: row.id });
      else if (ev.status === "warn") rowIssues.push({ code: VOLUME_ISSUE_CODES.CELL, sev: "warn", msg: `${col.name}: ${ev.msg ?? "periksa nilai"}`, rowId: row.id });
    });
    if (outCol) {
      const v = cells[outCol.id]?.value;
      if (typeof v === "number" && Number.isFinite(v)) {
        total += v;
        filled++;
      }
    }
    issues.push(...rowIssues);
    rows.push({ rowId: row.id, cells, issues: rowIssues });
  });
  return { rows, output: { columnId: outCol?.id, name: outCol?.name, value: total, filled }, issues };
}

/**
 * Volume neto satu pekerjaan menurut aturan anti hitung ganda P1:
 * - pekerjaan yang memakai referensi eksplisit (VolRow.ref / VolumeColumn.ref /
 *   VolumeCell.refIds) dan proyeknya diketahui → resolver graf P4 (rantai, faktor,
 *   tanda, siklus; nilai tak terselesaikan tidak pernah dianggap 0 diam-diam);
 * - tabel aktif + kolom keluaran → total keluaran tabel (A3), rincian lama/qty diabaikan;
 * - tanpa keluaran tabel → rincian lama (`volSum`), lalu qty langsung (perilaku lama).
 *
 * Catatan: resolver P4 membaca nilai cache sel (semantik dokumen P7), sedangkan
 * jalur tabel A3 menilai ulang rumus. Kesegaran nilai sel bertabel ber-referensi
 * diperiksa oleh panel Audit Volume (P9).
 */
export function itemVolumeA12(it: WorkItem, legacySum: (rows: VolRow[]) => number, p?: Project, sheetId?: string): number {
  if (p && hasItemRefs(it)) {
    const resolved = resolveVolumeNode(p, sheetId ?? p.multiRab?.activeId ?? p.id, { itemId: it.id });
    // Siklus/nilai tak terselesaikan = NaN; RAB tidak boleh menerbitkan total palsu.
    return Number.isFinite(resolved) ? resolved : 0;
  }
  const table = activeVolumeTable(it);
  if (table && tableOutputColumn(table)) {
    const ev = evaluateTableA12(table);
    return ev.output.filled ? ev.output.value : 0;
  }
  return it.vol && it.vol.length ? legacySum(it.vol) : (it.qty ?? 0);
}

/**
 * Nilai satu node referensi (item/baris/sel) pada sheet tertentu.
 * NaN = tidak terselesaikan (siklus/target hilang) — pemanggil wajib menanganinya
 * eksplisit, tidak boleh menganggapnya 0.
 */
export function resolveVolumeNode(p: Project, sheetId: string, from: { itemId: string; rowId?: string; tableId?: string; columnId?: string }): number {
  return resolveRefValue(p, graphOf(p), { sheetId, ...from }).value;
}

function graphOf(p: Project): RefGraph {
  let g = refGraphCache.get(p);
  if (!g) {
    g = buildRefGraph(p);
    refGraphCache.set(p, g);
  }
  return g;
}

/** Apakah pekerjaan memakai referensi eksplisit (sumber sisi graf P4)? */
export function hasItemRefs(it: WorkItem): boolean {
  if ((it.vol ?? []).some((r: VolRow) => r.ref)) return true;
  for (const t of it.volTables ?? []) {
    if (t.columns.some((c: VolumeColumn) => c.ref)) return true;
    // refIds hanya menjadi sisi graf pada kolom bertipe "reference" (P4 §2).
    if (!t.columns.some((c: VolumeColumn) => c.type === "reference")) continue;
    for (const row of t.rows) for (const cell of Object.values(row.cells) as VolumeCell[]) if (cell.refIds?.length) return true;
  }
  return false;
}

const refGraphCache = new WeakMap<Project, RefGraph>();
