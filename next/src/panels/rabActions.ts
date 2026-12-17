"use client";
// Aksi lembar RAB. Semua state berada di store sehingga draf, seleksi, kolom aktif, lipatan bab dan filter
// bertahan saat panel dipindah/workspace diganti/browser dimuat ulang. Operasi massal = satu transaksi undo.
import { parseNum, rp } from "@/core/format";
import { parseNumeric } from "@/domain/formula";
import type { Row } from "@/domain/compute";
import { ahspByCode, compute } from "@/domain/compute";
import type { WorkItem, VolRow } from "@/domain/types";
import { openDialog, toast } from "@/state/app";
import { openPanel } from "@/state/layout";
import { addRow, addRowsAfter, deleteRow, deleteRows, getComputed, getProject, indentRow, mutate, moveRow, newItemId, updateItem } from "@/state/project";
import { getSel, getUi, pkey, selectItem, setUi, useUi } from "@/state/ui";
import { ALL_COLS, analyzePaste, cellRaw, EDITABLE_COLS, type GridSel, type PasteRow, type SelBox, type PasteAnalysis } from "./gridIO";

export interface EditDraft {
  id: string;
  col: string;
  value: string;
  /** Pesan galat inline saat rumus/angka ditolak pada konfirmasi — draf tetap dipertahankan. */
  error?: string;
}

export const RAB_COLS = ALL_COLS.filter((c) => c.def);
export const RAB_DEFAULT_ORDER = RAB_COLS.map((c) => c.k);

export const getEdit = () => getUi<EditDraft | null>(pkey("edit"), null);
const numStr = (n: number) => String(Math.round(n * 1e6) / 1e6).replace(".", ",");
export const getGridSel = () => getUi<GridSel | null>(pkey("gsel"), null);
export const setGridSel = (s: GridSel | null) => setUi(pkey("gsel"), s);
export const useGridSel = () => useUi<GridSel | null>(pkey("gsel"), null);

function whyLocked(r: Row, col: string): string | null {
  if (col === "no" || col === "total" || col === "bobot" || col === "wbs" || col === "vsource" || col === "psource" || col === "status" || col === "tax" || col === "level" || col === "note") return "Kolom ini dihitung otomatis";
  if (r.type === "group") return col === "name" ? null : "Baris kelompok hanya memiliki uraian; nilainya adalah jumlah isi kelompok";
  if (col === "vol" && r.item.vol?.length) return `Volume berasal dari Rincian Volume (${r.item.vol.length} baris) — ubah di panel Rincian Volume`;
  if (col === "price" && r.ahsp) return `Harga satuan berasal dari AHSP ${r.ahsp} — kosongkan Kode AHSP untuk memakai harga langsung`;
  return null;
}

export function startEdit(id: string, col: string, initial?: string): boolean {
  const c = getComputed();
  const r = c?.byId.get(id);
  if (!r) return false;
  const why = whyLocked(r, col);
  if (why) {
    toast(why);
    if (col === "vol" && r.item.vol?.length) openPanel("tool.vol");
    else if (col === "price" && r.ahsp) openPanel("tool.ahsp");
    else if (col === "note") openPanel("tool.note");
    else if (col === "status") openPanel("tool.valid");
    else if (col === "vsource" && r.src === "bim") openPanel("tool.els");
    return false;
  }
  const cur =
    col === "name" ? r.name
    : col === "ahsp" ? r.ahsp
    : col === "unit" ? r.unit
    : col === "code" ? (r.item.code ?? "")
    : col === "loc" ? (r.item.loc ?? "")
    : col === "cat" ? (r.item.cat ?? "")
    : col === "vol" ? (r.item.qtyExpr ?? (r.item.qty === undefined ? "" : numStr(r.item.qty)))
    : col === "price" ? (r.item.priceExpr ?? (r.item.price === undefined ? "" : numStr(r.item.price)))
    : "";
  setUi(pkey("edit"), { id, col, value: initial ?? cur });
  return true;
}

const badNumeric = (col: string) => (col === "vol" ? "Volume" : "Harga satuan");
export function commitEdit(): boolean {
  const e = getEdit();
  if (!e) return true;
  const r = getComputed()?.byId.get(e.id);
  if (r) {
    const v = e.value.trim();
    if (e.col === "name") {
      if (v !== r.name) updateItem(r.id, { name: v }, "Ubah uraian");
    } else if (e.col === "unit") {
      if (v !== r.unit) updateItem(r.id, { unit: v }, "Ubah satuan");
    } else if (e.col === "code") {
      if (v !== (r.item.code ?? "")) updateItem(r.id, { code: v || undefined }, "Ubah kode pekerjaan");
    } else if (e.col === "loc") {
      if (v !== (r.item.loc ?? "")) updateItem(r.id, { loc: v || undefined }, "Ubah lokasi");
    } else if (e.col === "cat") {
      if (v !== (r.item.cat ?? "")) updateItem(r.id, { cat: v || undefined }, "Ubah kategori");
    } else if (e.col === "ahsp") {
      const code = v.toUpperCase();
      if (code !== r.ahsp) {
        const a = code ? ahspByCode(getProject(), code) : undefined;
        const patch: Partial<WorkItem> = { ahsp: code || undefined };
        if (a && !r.unit) patch.unit = a.unit;
        if (a && !r.name) patch.name = a.name;
        updateItem(r.id, patch, code ? `Terapkan AHSP ${code}` : "Lepas AHSP");
        if (code && !a) toast(`Kode ${code} belum ada di database — ditandai pada panel Validasi`);
        else if (code) toast(`AHSP ${code} diterapkan${a ? ` — ${a.name}` : ""}`);
      }
    } else if (e.col === "vol" || e.col === "price") {
      const parsed = parseNumeric(v);
      if (v && !parsed.ok) {
        const msg = parsed.message ?? "Rumus tidak valid";
        setUi(pkey("edit"), { ...e, error: msg });
        toast(`${badNumeric(e.col)} "${v}": ${msg} — perbaiki atau tekan Esc`);
        return false;
      }
      const isExpr = v.startsWith("=");
      const num = parsed.ok ? (parsed.value as number) : 0;
      if (isExpr && num < 0) {
        const msg = `${badNumeric(e.col)} negatif (${num})`;
        setUi(pkey("edit"), { ...e, error: msg });
        toast(`${msg} — periksa kembali rumus`);
        return false;
      }
      if (e.col === "vol") {
        if (r.item.vol?.length) {
          const msg = "Volume berasal dari Rincian Volume — edit di panel Rincian Volume";
          setUi(pkey("edit"), { ...e, error: msg });
          toast(msg);
          return false;
        }
        updateItem(r.id, { qty: v ? num : 0, qtyExpr: isExpr ? v : undefined }, isExpr ? "Ubah volume (rumus)" : "Ubah volume");
      } else {
        if (r.ahsp) {
          const msg = `Harga satuan berasal dari AHSP ${r.ahsp} — kosongkan Kode AHSP untuk harga langsung`;
          setUi(pkey("edit"), { ...e, error: msg });
          toast(msg);
          return false;
        }
        updateItem(r.id, { price: v ? num : undefined, priceExpr: isExpr ? v : undefined }, isExpr ? "Ubah harga satuan (rumus)" : "Ubah harga satuan langsung");
      }
    }
  }
  setUi(pkey("edit"), null);
  return true;
}
export const cancelEdit = () => getEdit() && setUi(pkey("edit"), null);

export function clickCell(id: string, col: string) {
  const e = getEdit();
  if (e && (e.id !== id || e.col !== col) && !commitEdit()) return;
  if (getSel() !== id) selectItem(id);
  if (getUi(pkey("col"), "name") !== col) setUi(pkey("col"), col);
}

export function toggleCollapse(id: string) {
  const k = pkey("collapsed");
  const cur = { ...getUi<Record<string, true>>(k, {}) };
  if (cur[id]) delete cur[id];
  else cur[id] = true;
  setUi(k, cur);
}
/** Expand berdasarkan level: tampilkan kelompok dengan level < n; lipat sisanya. */
export function expandThroughLevel(level: number) {
  const c = getComputed();
  if (!c) return;
  const m: Record<string, true> = {};
  c.rows.forEach((r) => {
    if (r.type === "group" && r.level >= level) m[r.id] = true;
  });
  setUi(pkey("collapsed"), m);
}
export function setAllCollapsed(v: boolean) {
  const c = getComputed();
  if (!c) return;
  const m: Record<string, true> = {};
  if (v) c.rows.forEach((r) => r.type === "group" && (m[r.id] = true));
  setUi(pkey("collapsed"), m);
}

export function addAndEdit(kind: "bab" | "sub" | "item") {
  if (!commitEdit()) return;
  const id = addRow(kind, getSel());
  if (!id) return;
  openPanel("doc.rab");
  selectItem(id, true);
  setUi(pkey("col"), "name");
  setGridSel({ boxes: [{ a: { id, col: "name" }, b: { id, col: "name" } }], active: { id, col: "name" } });
  const r = getComputed()?.byId.get(id);
  setUi(pkey("edit"), { id, col: "name", value: r?.name ?? "" });
}
export function deleteSelected() {
  const ids = selectedRowIds();
  if (!ids.length) return toast("Pilih baris yang akan dihapus");
  cancelEdit();
  const c = getComputed();
  const groups = ids.filter((id) => c?.byId.get(id)?.type === "group");
  const childCount = groups.reduce((s, id) => s + (c?.byId.get(id)?.nItems ?? 0), 0);
  const impact = ids.reduce((s, id) => s + (c?.byId.get(id)?.total ?? 0), 0);
  const exec = () => {
    const next = deleteRows(ids);
    selectItem(next);
    toast(
      groups.length
        ? `${ids.length} baris dihapus (termasuk ${groups.length} kelompok) — Ctrl+Z untuk mengurungkan`
        : `${ids.length} baris dihapus — Ctrl+Z untuk mengurungkan`,
    );
  };
  if (childCount > 0 || ids.length > 1) {
    openDialog({
      title: groups.length ? "Hapus Kelompok Pekerjaan" : `Hapus ${ids.length} Baris`,
      message: `${groups.length ? `${groups.length} kelompok (berisi ${childCount} pekerjaan)` : `${ids.length} baris`} akan dihapus${impact > 0 ? ` dengan nilai Rp ${rp(impact)}` : ""}. Penghapusan menjadi satu langkah dan dapat dibatalkan dengan Ctrl+Z.`,
      danger: true,
      okLabel: "Hapus",
      onOk: exec,
    });
  } else {
    exec();
  }
}
export function selectedRowIds(): string[] {
  const sel = getGridSel();
  if (!sel) return getSel() ? [getSel() as string] : [];
  const out = new Set<string>();
  const vis = visibleRowIndex(sel);
  for (const b of sel.boxes) {
    const i0 = vis.get(b.a.id);
    const i1 = vis.get(b.b.id);
    if (i0 === undefined || i1 === undefined) continue;
    const [a, d] = i0 <= i1 ? [i0, i1] : [i1, i0];
    for (let i = a; i <= d; i++) out.add(visRowId(i));
  }
  return [...out];
}
let _visIds: string[] = [];
let _visIndex = new Map<string, number>();
export function setVisibleRows(ids: string[]) {
  _visIds = ids;
  _visIndex = new Map(ids.map((id, i) => [id, i]));
}
const visibleRowIndex = (_sel: GridSel | null) => _visIndex;
const visRowId = (i: number) => _visIds[i];
export function moveSelected(d: -1 | 1) {
  const ids = selectedRowIds();
  const id = ids[0] ?? getSel();
  if (!id) return toast("Pilih baris terlebih dahulu");
  if (!moveRow(id, d)) toast("Baris sudah berada di batas kelompoknya");
  else selectItem(id, true);
}
export function indentSelected(d: -1 | 1) {
  const id = getSel();
  if (!id) return toast("Pilih baris terlebih dahulu");
  if (!indentRow(id, d)) toast(d > 0 ? "Tidak ada kelompok di atasnya untuk menjadi induk" : "Baris sudah di tingkat teratas");
}

/** Tempel dari Excel: tiap baris = Uraian [tab] Satuan [tab] Volume [tab] Harga satuan [tab] (AHSP). */
export function pasteRows(text: string, targetId?: string | null): number {
  const a = analyzePaste(text);
  const list = a.rows
    .filter((r) => !r.skip && r.status !== "error")
    .map((r) => {
      const it: Partial<WorkItem> = { name: r.name.trim(), unit: r.unit.trim(), qty: r.vol ?? 0 };
      if (r.price !== null) it.price = r.price;
      if (r.ahsp) {
        it.ahsp = r.ahsp;
      }
      return it;
    });
  if (!list.length) return 0;
  addRowsAfter(targetId ?? getSel(), list);
  return list.length;
}

/** Menerapkan baris hasil pratinjau impor yang tidak di-skip dan tidak bermasalah. */
export function applyPasteRows(rows: PasteRow[], targetId?: string | null) {
  const list: Partial<WorkItem>[] = [];
  for (const r of rows) {
    if (r.skip || r.status === "error") continue;
    const it: Partial<WorkItem> = { name: r.name.trim(), unit: r.unit.trim(), qty: r.vol ?? 0 };
    if (r.price !== null) it.price = r.price;
    if (r.ahsp) it.ahsp = r.ahsp;
    list.push(it);
  }
  if (!list.length) {
    toast("Tidak ada baris untuk diterapkan");
    return;
  }
  addRowsAfter(targetId ?? getSel(), list);
  toast(`${list.length} baris ditempel sebagai satu transaksi — Ctrl+Z untuk mengurungkan`);
}

export function setVolRowsDirect(itemId: string, rows: VolRow[], label: string) {
  const p = getProject();
  if (!p) return;
  mutate(label, (pp) => ({ ...pp, items: pp.items.map((it) => (it.id === itemId ? { ...it, vol: rows } : it)) }), itemId);
}

export const TSV_COLS = ["name", "unit", "vol", "price", "ahsp"];
export { analyzePaste, parseNum, parseNumeric, compute, EDITABLE_COLS, cellRaw };


// Kait jembatan: perintah di ribbon memanggil ulang handler yang hidup di dalam grid
export const gridHooks: { fillDown?: () => void; copyTo?: (mode: "fillDown") => void } = {};
