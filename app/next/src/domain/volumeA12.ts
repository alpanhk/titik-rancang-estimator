// A12 (P12) — jembatan integrasi volume untuk `compute`.
//
// Kenapa modul ini ada: `compute.ts` butuh aturan keluaran tabel aktif P1 yang
// dinilai mesin A3, tetapi `domain/volumeP2.ts` (yang memiliki `evaluateTable`)
// mengimpor `@/state/project`; `state/project.ts` mengimpor `compute.ts`, sehingga
// `compute` tidak boleh mengimpor volumeP2 tanpa siklus inisialisasi modul
// (compute → volumeP2 → project → compute). Modul ini murni tanpa React/store,
// hanya bergantung pada volumeP1 (model), volumeP3 (mesin rumus) dan volumeP4
// (graf referensi) yang semuanya tidak mengimpor state.
//
// Semantik evaluasi di bawah adalah cermin `volumeP2.evaluateTable` /
// `tableFormulaContext` (kontrak P/agen/P2/api.md §3.3). Bila perilaku P2 berubah,
// modul ini ikut diselaraskan oleh A12.
import type { Project, VolRow, VolumeCell, VolumeColumn, VolumeTable, WorkItem } from "./types";
import { activeVolumeTable, tableOutputColumn, VOLUME_ISSUE_CODES, type VolumeIssue } from "./volumeP1";
import { evaluateTableCell, type FormulaContext } from "./volumeP3";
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

const paramKey = (name: string): string => name.trim().replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");

/**
 * Konteks rumus satu baris worksheet (cermin `volumeP2.tableFormulaContext`):
 * sel A1 semua baris dari nilai cache + parameter bernama kolom baris ini.
 */
export function tableFormulaContextA12(t: VolumeTable, rowIndex: number): FormulaContext {
  const cells = new Map<string, number | string>();
  const params: Record<string, number> = {};
  for (let ri = 0; ri < t.rows.length; ri++) {
    const row = t.rows[ri];
    t.columns.forEach((col, ci) => {
      const cell = row.cells[col.id];
      const v = cell?.value;
      if (typeof v === "number" && Number.isFinite(v)) cells.set(cellAddressA12(ci, ri + 1), v);
      else if (typeof v === "string") cells.set(cellAddressA12(ci, ri + 1), v);
      if (ri === rowIndex && typeof v === "number" && Number.isFinite(v)) {
        const k = paramKey(col.name);
        if (k) params[k] = v;
        params[col.id] = v;
      }
    });
  }
  return { cells, params, decimalComma: true };
}

export interface EvaluatedTableA12 {
  rows: { rowId: string; cells: Record<string, VolumeCell>; issues: VolumeIssue[] }[];
  output: { columnId?: string; name?: string; value: number; filled: number };
  issues: VolumeIssue[];
}

/**
 * Evaluasi seluruh sel tabel memakai mesin A3 (cermin `volumeP2.evaluateTable`).
 * Nilai cache tersimpan tidak ditimpa; baris dievaluasi berurutan sehingga
 * kolom sesudahnya dapat merujuk hasil kolom sebelumnya dalam baris yang sama.
 */
export function evaluateTableA12(t: VolumeTable): EvaluatedTableA12 {
  const rows: EvaluatedTableA12["rows"] = [];
  const issues: VolumeIssue[] = [];
  const outCol = tableOutputColumn(t);
  let total = 0;
  let filled = 0;
  t.rows.forEach((row, ri) => {
    const base = tableFormulaContextA12(t, ri);
    const cellsMap = new Map<string, number | string>(base.cells ?? []);
    const paramsMap: Record<string, number> = { ...(base.params ?? {}) };
    const ctx: FormulaContext = { ...base, cells: cellsMap, params: paramsMap };
    const cells: Record<string, VolumeCell> = {};
    const rowIssues: VolumeIssue[] = [];
    t.columns.forEach((col: VolumeColumn, ci: number) => {
      const cell = row.cells[col.id];
      if (!cell) return;
      const ev = evaluateTableCell(cell, col, ctx);
      cells[col.id] = ev;
      if (typeof ev.value === "number" && Number.isFinite(ev.value)) {
        const key = paramKey(col.name);
        if (key) paramsMap[key] = ev.value;
        cellsMap.set(cellAddressA12(ci, ri + 1), ev.value);
      }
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
