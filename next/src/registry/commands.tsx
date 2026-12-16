"use client";
// COMMAND REGISTRY — satu definisi perintah untuk ribbon, palet perintah (Ctrl+K), pintasan keyboard dan menu.
import {
  ArrowDown, ArrowUp, BookOpen, Box, ChevronsDownUp, ChevronsUpDown, ClipboardPaste, Command as CmdIcon, Download, Eye, FilePlus2, FileSpreadsheet,
  FolderOpen, IndentDecrease, IndentIncrease, LayoutGrid, LayoutTemplate, Link2, Locate, Lock, LocateFixed, Maximize2, PanelTop, Pencil, Play, Plus, Printer,
  Redo2, RefreshCw, RotateCcw, RotateCw, Rows2, Save, Search, Trash2, Undo2, Upload, X, FolderTree, Layers, History, Columns3, Copy, ZoomIn, ZoomOut, FileDown, FileUp, Move, Rows3, Check, type LucideIcon,
} from "lucide-react";
import { fmt } from "@/core/format";
import { freezePersist } from "@/core/store";
import { SAMPLE_ID } from "@/data/sample";
import * as M from "@/docking/model";
import { PRESETS } from "@/docking/presets";
import type { VolKind } from "@/domain/types";
import { addAndEdit, commitEdit, deleteSelected, expandThroughLevel, gridHooks, indentSelected, moveSelected, selectedRowIds, setAllCollapsed, startEdit } from "@/panels/rabActions";

export const cmdItem = (id: string): MenuItem => {
  const c = CMD.get(id);
  return c ? { label: c.title, icon: c.icon, keys: c.keys, run: c.run, disabled: c.enabled ? !c.enabled() : false } : { sep: true };
};
import { appStore, openDialog, toast, type MenuItem } from "@/state/app";
import {
  closeBimPanels, deleteWorkspace, getLayout, isCustomWs, layoutStore, openPanel, renameWorkspace, rescueFloats, resetWorkspace, restorePrevLayout,
  saveWorkspace, saveWorkspaceAs, switchWorkspace, toggleMaxPanel, togglePanel, wsName,
} from "@/state/layout";
import { closeProject, createProject, duplicateProject, duplicateRows, exportProjectFile, getComputed, getProject, linkSampleModel, moveToGroup, openProject, projectStore, redo, saveProjectNow, setVolRows, undo } from "@/state/project";
import { getSel, getUi, isLocked, pkey, selectItem, setUi, toggleLock } from "@/state/ui";
import { PANEL_MAP, PANELS } from "./meta";

export interface Command {
  id: string;
  title: string;
  short?: string;
  icon: LucideIcon;
  keys?: string;
  tip?: string;
  cat: string;
  run: () => void;
  menu?: () => MenuItem[];
  enabled?: () => boolean;
  checked?: () => boolean;
}

const list: Command[] = [];
const add = (...c: Command[]) => list.push(...c);
const hasProject = () => !!getProject();
const hasSel = () => !!getSel() && hasProject();

export function newProjectDialog() {
  openDialog({
    title: "Proyek Baru",
    message: "Proyek langsung dibuka pada lembar RAB. Model BIM bersifat opsional dan dapat ditautkan kapan saja.",
    fields: [
      { key: "name", label: "Nama proyek", value: "", placeholder: "mis. Pembangunan Rumah Tinggal 2 Lantai" },
      { key: "lokasi", label: "Lokasi", value: "", placeholder: "Kota / Kabupaten" },
      { key: "tpl", label: "Isi awal", value: "kosong", options: [["kosong", "RAB kosong"], ["template", "Struktur bab standar gedung (12 bab)"]] },
    ],
    okLabel: "Buat Proyek",
    onOk: (v) => {
      createProject(v.name, v.lokasi, v.tpl === "template");
      switchWorkspace("estimasi");
      openPanel("doc.rab");
      layoutStore.set({ ribbonTab: "beranda" });
      appStore.set({ file: false });
      toast("Proyek dibuat — mulai dengan Tambah Bab atau Tambah Pekerjaan");
    },
  });
}
function toggleFormulaBar() {
  setUi("rab.formulabar", !getUi("rab.formulabar", true));
}
export function openFindReplace() {
  appStore.set({ findReplace: true });
}
function densityCycle() {
  const order = ["compact", "standard", "comfortable"] as const;
  const cur = getUi<string>("rab.density", "standard");
  const next = order[(order.indexOf(cur as (typeof order)[number]) + 1) % order.length];
  setUi("rab.density", next);
  toast(`Kepadatan baris: ${next}`);
}
export function saveAsDialog() {
  openDialog({
    title: "Simpan Workspace Sebagai",
    message: "Menyimpan susunan panel saat ini sebagai workspace baru. Data proyek tidak terpengaruh.",
    fields: [{ key: "name", label: "Nama workspace", value: "", placeholder: "mis. Estimasi Pribadi" }],
    okLabel: "Simpan",
    onOk: (v) => {
      saveWorkspaceAs(v.name);
      toast(`Workspace "${v.name || "Workspace Saya"}" disimpan`);
    },
  });
}
function doSave() {
  if (!hasProject()) return;
  commitEdit();
  const r = saveProjectNow();
  appStore.set({ msg: { text: r.ok ? `Tersimpan — ${r.message}` : `GAGAL MENYIMPAN — ${r.message}`, t: Date.now() } });
  toast(r.ok ? "Proyek tersimpan dan diverifikasi" : `Penyimpanan gagal: ${r.message}`);
}

function moveToDialog() {
  const ids = selectedRowIds();
  const p = getProject();
  if (!p || !ids.length) return toast("Pilih pekerjaan/kelompok yang akan dipindahkan");
  const groups = p.items.filter((i) => i.type === "group");
  if (!groups.length) return toast("Proyek belum punya bab tujuan");
  openDialog({
    title: "Pindahkan ke kelompok",
    message: `Memindahkan ${ids.length} baris (beserta isinya bila kelompok) ke akhir kelompok tujuan.`,
    fields: [{ key: "target", label: "Kelompok tujuan", value: groups[0].id, options: groups.map((g) => [g.id, `${"　".repeat(Math.min(g.level, 6))}${g.name}`]) }],
    okLabel: "Pindahkan",
    onOk: (v) => {
      if (moveToGroup(ids, v.target)) toast("Dipindahkan — Ctrl+Z untuk mengurungkan");
      else toast("Kelompok tujuan tidak valid");
    },
  });
}
function duplicateSel() {
  const ids = selectedRowIds();
  if (!ids.length) return toast("Pilih baris/kelompok yang akan diduplikasi");
  const n = duplicateRows(ids).length;
  toast(`${n} kelompok/baris diduplikasi (dengan ID baru) — Ctrl+Z untuk mengurungkan`);
}
function resetSim() {
  openDialog({
    title: "Reset Simulasi",
    message: "Mengembalikan proyek contoh, semua workspace dan konteks kerja ke kondisi awal. Proyek yang Anda buat di browser ini ikut dihapus.",
    danger: true,
    okLabel: "Reset Semua",
    onOk: () => {
      freezePersist();
      Object.keys(localStorage)
        .filter((k) => k.startsWith("tr."))
        .forEach((k) => localStorage.removeItem(k));
      location.reload();
    },
  });
}

export function wsMenu(): MenuItem[] {
  const s = layoutStore.get();
  return [
    { head: "Workspace bawaan" },
    ...PRESETS.map((p): MenuItem => ({ label: `${p.name} — ${p.desc}`, checked: s.ws === p.id, run: () => switchWorkspace(p.id) })),
    ...(s.custom.length ? [{ head: "Workspace saya" } as MenuItem] : []),
    ...s.custom.map((c): MenuItem => ({ label: c.name, checked: s.ws === c.id, run: () => switchWorkspace(c.id) })),
    { sep: true },
    { label: "Simpan workspace sebagai…", icon: LayoutTemplate, run: saveAsDialog },
    { label: "Reset workspace ini", icon: RotateCcw, run: () => CMD.get("ws.reset")?.run() },
    { label: "Pulihkan layout sebelumnya", icon: History, run: () => CMD.get("ws.prev")?.run(), disabled: !s.hist.length },
  ];
}
export function panelsMenu(): MenuItem[] {
  const l = getLayout();
  const out: MenuItem[] = [];
  let cat = "";
  [...PANELS]
    .sort((a, b) => a.cat.localeCompare(b.cat))
    .forEach((p) => {
      if (p.cat !== cat) {
        cat = p.cat;
        out.push({ head: cat });
      }
      out.push({ label: p.title, icon: p.icon, checked: M.isOpen(l, p.id), run: () => togglePanel(p.id) });
    });
  return out;
}

function csvExport() {
  try {
  const p = getProject();
  const c = getComputed();
  if (!p || !c) return;
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = [["No", "Uraian Pekerjaan", "Kode AHSP", "Satuan", "Volume", "Harga Satuan", "Jumlah Harga"].join(";")];
  c.rows.forEach((r) => rows.push([q(r.type === "group" ? r.no : r.path), q(r.name), r.ahsp, r.unit, r.type === "item" ? fmt(r.volume, 2) : "", r.type === "item" ? fmt(r.price, 2) : "", fmt(r.total, 2)].join(";")));
  const blob = new Blob(["\ufeff" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `RAB - ${p.info.name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("RAB diekspor ke CSV (dapat dibuka di Excel)");
  } catch {
    toast("Ekspor CSV gagal — coba lagi atau gunakan Ekspor Proyek (JSON)");
  }
}
const PRINT_CSS = `body{font:11px 'Segoe UI',Arial,sans-serif;color:#111;margin:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:3px 6px;vertical-align:top}th{background:#eee}.num{text-align:right;white-space:nowrap}h1{font-size:15px;margin:0}h2{font-size:12px;margin:2px 0 10px;font-weight:400}.g0 td{font-weight:700;background:#f3f3f3}.g1 td{font-weight:600}.kop{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:10px}.meta{font-size:10px;color:#444}.paper{box-shadow:none!important;margin:0!important;width:auto!important;padding:0!important}tfoot td{font-weight:700}.sim{font-size:9px;color:#666;margin-top:10px}`;
function printReport() {
  const el = document.querySelector(".paper");
  if (!el) {
    openPanel("doc.laporan");
    toast("Pratinjau laporan dibuka — tekan Cetak sekali lagi untuk mencetak");
    return;
  }
  const w = window.open("", "_blank", "width=920,height=1000");
  if (!w) return toast("Jendela cetak diblokir browser — izinkan pop-up untuk mencetak");
  w.document.write(`<html><head><title>Laporan - Titik Rancang Estimator</title><style>${PRINT_CSS}</style></head><body>${el.outerHTML}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
const guessKind = (unit: string): VolKind => (unit === "m³" ? "plt" : unit === "m²" ? "pl" : unit === "m'" || unit === "m" ? "p" : "n");
export function addVolRow(itemId?: string | null) {
  const id = itemId ?? getSel();
  const r = id ? getComputed()?.byId.get(id) : null;
  if (!r || r.type !== "item") return toast("Pilih satu pekerjaan (bukan bab) untuk menambah baris volume");
  const cur = r.item.vol ?? [];
  const first = !cur.length;
  const kind = first && (r.item.qty ?? 0) > 0 ? "n" : guessKind(r.unit);
  const row = { id: `${r.id}-v${Date.now().toString(36)}`, ket: first && (r.item.qty ?? 0) > 0 ? "Volume input langsung sebelumnya" : "", kind, n: first && (r.item.qty ?? 0) > 0 ? (r.item.qty ?? 0) : 1, p: 0, l: 0, t: 0 };
  setVolRows(r.id, [...cur, row], "Tambah baris volume");
  openPanel("tool.vol");
}
const setLap = (t: string) => () => {
  setUi("lap.type", t);
  openPanel("doc.laporan");
};
const tgl = (k: string, def = false) => () => setUi(k, !getUi(k, def));

// ---- Berkas & edit ----
add(
  { id: "file.new", title: "Proyek Baru…", short: "Proyek Baru", icon: FilePlus2, keys: "Alt+N", cat: "Berkas", run: newProjectDialog, tip: "Buat proyek dan langsung masuk ke lembar RAB" },
  { id: "file.open", title: "Buka / Pilih Proyek…", short: "Buka", icon: FolderOpen, keys: "Ctrl+O", cat: "Berkas", run: () => appStore.set({ file: true }) },
  { id: "file.save", title: "Simpan", icon: Save, keys: "Ctrl+S", cat: "Berkas", run: doSave, enabled: hasProject },
  { id: "file.sample", title: "Buka Proyek Contoh", icon: FolderOpen, cat: "Berkas", run: () => openProject(SAMPLE_ID) },
  { id: "file.empty", title: "Buka Proyek Kosong", icon: FolderOpen, cat: "Berkas", run: () => openProject("P-KOSONG"), enabled: () => !!projectStore.get().projects["P-KOSONG"] },
  { id: "file.close", title: "Tutup Proyek", icon: X, cat: "Berkas", run: closeProject, enabled: hasProject },
  { id: "file.reset", title: "Reset Simulasi…", short: "Reset Simulasi", icon: RefreshCw, cat: "Berkas", run: resetSim, tip: "Kembalikan data contoh dan seluruh workspace ke kondisi awal" },
  { id: "edit.undo", title: "Urungkan", icon: Undo2, keys: "Ctrl+Z", cat: "Edit", run: () => { const l = undo(); if (l) toast(`Diurungkan: ${l}`); }, enabled: () => projectStore.get().undo.length > 0 },
  { id: "edit.redo", title: "Ulangi", icon: Redo2, keys: "Ctrl+Y", cat: "Edit", run: () => { const l = redo(); if (l) toast(`Diulangi: ${l}`); }, enabled: () => projectStore.get().redo.length > 0 },
);
// ---- RAB ----
add(
  { id: "rab.addItem", title: "Tambah Pekerjaan", short: "Tambah Pekerjaan", icon: Plus, keys: "Insert", cat: "RAB", run: () => addAndEdit("item"), enabled: hasProject, tip: "Sisipkan pekerjaan setelah baris aktif (atau di dalam bab terpilih)" },
  { id: "rab.addBab", title: "Tambah Bab", icon: Rows2, keys: "Alt+B", cat: "RAB", run: () => addAndEdit("bab"), enabled: hasProject },
  { id: "rab.addSub", title: "Tambah Sub Bab", short: "Sub Bab", icon: Layers, keys: "Alt+U", cat: "RAB", run: () => addAndEdit("sub"), enabled: hasProject },
  { id: "rab.delete", title: "Hapus Baris", short: "Hapus", icon: Trash2, keys: "Ctrl+Delete", cat: "RAB", run: deleteSelected, enabled: hasSel },
  { id: "rab.up", title: "Pindah ke Atas", short: "Naik", icon: ArrowUp, keys: "Alt+ArrowUp", cat: "RAB", run: () => moveSelected(-1), enabled: hasSel },
  { id: "rab.down", title: "Pindah ke Bawah", short: "Turun", icon: ArrowDown, keys: "Alt+ArrowDown", cat: "RAB", run: () => moveSelected(1), enabled: hasSel },
  { id: "rab.indent", title: "Turunkan Tingkat", short: "Masuk", icon: IndentIncrease, keys: "Alt+Shift+ArrowRight", cat: "RAB", run: () => indentSelected(1), enabled: hasSel },
  { id: "rab.outdent", title: "Naikkan Tingkat", short: "Keluar", icon: IndentDecrease, keys: "Alt+Shift+ArrowLeft", cat: "RAB", run: () => indentSelected(-1), enabled: hasSel },
  { id: "rab.expandAll", title: "Buka Semua Bab", short: "Buka Semua", icon: ChevronsUpDown, cat: "RAB", run: () => setAllCollapsed(false), enabled: hasProject },
  { id: "rab.collapseAll", title: "Lipat Semua Bab", short: "Lipat Semua", icon: ChevronsDownUp, cat: "RAB", run: () => setAllCollapsed(true), enabled: hasProject },
  { id: "rab.goto", title: "Ke Baris Aktif", icon: LocateFixed, keys: "Ctrl+G", cat: "RAB", run: () => { const s = getSel(); if (s) { openPanel("doc.rab"); selectItem(s, true); } else toast("Belum ada baris aktif"); }, enabled: hasSel },
  { id: "rab.find", title: "Cari di RAB", short: "Cari", icon: Search, keys: "Ctrl+F", cat: "RAB", run: () => { openPanel("doc.rab"); setTimeout(() => (document.getElementById("rab-filter") as HTMLInputElement | null)?.focus(), 30); }, enabled: hasProject },
  { id: "rab.paste", title: "Tempel dari Excel", short: "Tempel Excel", icon: ClipboardPaste, cat: "RAB", run: () => { openPanel("doc.rab"); toast("Salin baris di Excel (Uraian | Satuan | Volume | Harga), klik tabel RAB, lalu tekan Ctrl+V"); }, enabled: hasProject },
  { id: "rab.rename", title: "Ubah Sel Aktif", short: "Ubah Sel", icon: Pencil, keys: "F2", cat: "RAB", run: () => { openPanel("doc.rab"); const s = getSel(); if (s) startEdit(s, getUi(pkey("col"), "name")); }, enabled: hasSel },
  { id: "vol.addRow", title: "Tambah Baris Volume", short: "Baris Volume", icon: Plus, cat: "Volume", run: () => addVolRow(), enabled: hasSel },
  { id: "ctx.lock", title: "Kunci Konteks Panel Aktif", short: "Kunci Konteks", icon: Lock, keys: "Alt+L", cat: "Tampilan", tip: "Panel aktif berhenti mengikuti pilihan — untuk membandingkan dua pekerjaan",
    run: () => { const f = layoutStore.get().focus; if (f && PANEL_MAP.get(f)?.sync) { toggleLock(f); toast(isLocked(f) ? `${PANEL_MAP.get(f)?.title}: konteks dikunci` : `${PANEL_MAP.get(f)?.title}: kembali mengikuti pilihan`); } else toast("Klik dulu panel yang mengikuti pekerjaan (Properties, Detail AHSP, Rincian Volume, Catatan…)"); },
    checked: () => { const f = layoutStore.get().focus; return !!f && isLocked(f); } },
);
// ---- RAB (Putaran 2) ----
add(
  { id: "rab.duplicate", title: "Duplikat Baris / Kelompok", short: "Duplikat", icon: Copy, cat: "RAB", run: duplicateSel, enabled: hasSel, tip: "Duplikasi baris/kelompok terpilih beserta isi dan ID baru" },
  { id: "rab.moveTo", title: "Pindahkan ke Kelompok…", short: "Pindah ke Bab", icon: Move, cat: "RAB", run: moveToDialog, enabled: hasSel, tip: "Pindahkan seleksi ke akhir kelompok tujuan (antar-bab)" },
  { id: "rab.fillDown", title: "Isi ke Bawah", short: "Isi ke Bawah", icon: Rows3, keys: "Ctrl+D", cat: "RAB", run: () => gridHooks.fillDown?.(), enabled: hasSel, tip: "Isi sel di bawah dari baris pertama seleksi" },
  { id: "rab.expandL1", title: "Perluas sampai Level 1 (Bab & Sub Bab)", icon: ChevronsUpDown, cat: "RAB", run: () => expandThroughLevel(1), tip: "Tampilkan bab dan sub bab saja", enabled: hasProject },
  { id: "rab.expandL2", title: "Perluas sampai Level 2", icon: ChevronsUpDown, cat: "RAB", run: () => expandThroughLevel(2), enabled: hasProject },
  { id: "rab.expandAll2", title: "Perluas Semua Level", icon: ChevronsUpDown, cat: "RAB", run: () => expandThroughLevel(99), enabled: hasProject },
  { id: "view.findReplace", title: "Cari dan Ganti…", short: "Cari & Ganti", icon: Search, keys: "Ctrl+H", cat: "Tampilan", run: openFindReplace, tip: "Cari dan ganti lintas proyek; satu transaksi undo", enabled: hasProject },
  { id: "view.formulabar", title: "Formula Bar", short: "Formula Bar", icon: PanelTop, cat: "Tampilan", run: toggleFormulaBar, checked: () => getUi("rab.formulabar", true), tip: "Tampilkan/sembunyikan formula bar di atas lembar RAB" },
  { id: "view.density", title: "Kepadatan Baris (Compact/Standard/Comfortable)", short: "Kepadatan", icon: Rows3, cat: "Tampilan", run: densityCycle, tip: "Kepadatan baris lembar kerja" },
  { id: "view.zoomIn", title: "Perbesar Lembar", short: "Perbesar", icon: ZoomIn, keys: "Ctrl+=", cat: "Tampilan", run: () => setUi("rab.zoom", Math.min(1.5, Math.round((getUi("rab.zoom", 1) + 0.1) * 10) / 10)), tip: "Perbesar tampilan tabel (Ctrl+roda juga jalan)" },
  { id: "view.zoomOut", title: "Perkecil Lembar", short: "Perkecil", icon: ZoomOut, keys: "Ctrl+-", cat: "Tampilan", run: () => setUi("rab.zoom", Math.max(0.75, Math.round((getUi("rab.zoom", 1) - 0.1) * 10) / 10)) },
  { id: "view.zoomReset", title: "Perbesaran 100%", short: "100%", icon: Check, keys: "Ctrl+0", cat: "Tampilan", run: () => setUi("rab.zoom", 1) },
  { id: "file.export", title: "Ekspor Proyek (JSON simulasi)…", short: "Ekspor Proyek", icon: FileDown, cat: "Berkas", run: () => { if (exportProjectFile()) toast("Berkas .trnext.json diekspor — format simulasi, bukan .tre3"); else toast("Ekspor gagal: berkas tidak dapat dibuat/diunduh browser — coba lagi"); }, enabled: hasProject, tip: "Unduh salinan proyek sebagai JSON untuk impor ulang" },
  { id: "file.import", title: "Impor Proyek (JSON simulasi)…", short: "Impor Proyek", icon: FileUp, cat: "Berkas", run: () => (document.getElementById("tr-import-file") as HTMLInputElement | null)?.click(), tip: "Buka berkas proyek hasil ekspor (.trnext.json); backup otomatis dibuat dan diverifikasi sebelum impor, hasilnya dilaporkan setelah impor" },
  { id: "file.duplicate", title: "Duplikasi Proyek", short: "Duplikasi Proyek", icon: Copy, cat: "Berkas", run: () => (duplicateProject() ? toast("Duplikasi proyek terbuka") : undefined), enabled: hasProject },
);

// ---- Panel (buka / fokus) ----
const PKEY: Record<string, string> = { "doc.rab": "Alt+1", "tool.ahsp": "Alt+2", "tool.vol": "Alt+3", "tool.props": "Alt+4", "tool.valid": "Alt+5", "tool.nav": "Alt+6", "tool.db": "Alt+7", "doc.bantuan": "F1" };
PANELS.forEach((p) =>
  add({ id: `open:${p.id}`, title: p.title, short: ({ "doc.database":"Database", "doc.bim":"BIM QTO", "doc.planning":"Planning", "doc.commercial":"Cost 5D", "doc.data":"Data", "tool.resources":"Sumber Daya", "tool.bbs":"BBS" } as Record<string,string>)[p.id], icon: p.icon, keys: PKEY[p.id], cat: `Panel · ${p.cat}`, tip: p.desc, run: () => openPanel(p.id), enabled: hasProject, checked: () => hasProject() && M.isOpen(getLayout(), p.id) }),
);
// ---- BIM (simulasi) ----
add(
  { id: "bim.closeAll", title: "Tutup Semua Panel BIM", short: "Tutup Panel BIM", icon: X, cat: "BIM", run: () => { closeBimPanels(); toast("Semua panel BIM ditutup — RAB tetap dapat disusun manual"); }, enabled: hasProject },
  { id: "bim.sync", title: "Impor Konektor Revit JSON", short: "Sinkron Revit", icon: RefreshCw, cat: "BIM", run: () => openPanel("doc.bim"), enabled: hasProject },
  { id: "bim.ifc", title: "Impor IFC STEP (metadata)", short: "Impor IFC", icon: Upload, cat: "BIM", run: () => openPanel("doc.bim"), enabled: hasProject },
  { id: "bim.link", title: "Tautkan Model Contoh", short: "Model Contoh", icon: Link2, cat: "BIM", run: () => { linkSampleModel(); openPanel("tool.bim"); }, enabled: () => !!getProject() && !getProject()?.hasModel },
  { id: "bim.rotL", title: "Putar Model ke Kiri", short: "Putar Kiri", icon: RotateCcw, cat: "BIM", run: () => setUi("bim.yaw", (getUi("bim.yaw", -35) - 15 + 360) % 360), enabled: hasProject },
  { id: "bim.rotR", title: "Putar Model ke Kanan", short: "Putar Kanan", icon: RotateCw, cat: "BIM", run: () => setUi("bim.yaw", (getUi("bim.yaw", -35) + 15) % 360), enabled: hasProject },
  { id: "bim.iso", title: "Isolasi Elemen Terkait", short: "Isolasi", icon: Eye, cat: "BIM", run: tgl("bim.iso"), checked: () => getUi("bim.iso", false), enabled: hasProject, tip: "Hanya tampilkan elemen milik pekerjaan aktif" },
  { id: "tl.play", title: "Putar Simulasi 4D", short: "Putar 4D", icon: Play, cat: "Jadwal", run: () => { setUi("tl.on", true); setUi("tl.play", !getUi("tl.play", false)); openPanel("tool.tl"); }, checked: () => getUi("tl.play", false), enabled: hasProject },
  { id: "tl.model", title: "Warnai Model Menurut Jadwal", short: "Status 4D", icon: Box, cat: "Jadwal", run: tgl("tl.on"), checked: () => getUi("tl.on", false), enabled: hasProject },
  { id: "jadwal.kurva", title: "Tampilkan Kurva S", short: "Kurva S", icon: Eye, cat: "Jadwal", run: tgl("jadwal.kurva", true), checked: () => getUi("jadwal.kurva", true), enabled: hasProject },
);
// ---- Laporan ----
add(
  { id: "lap.rab", title: "Laporan RAB", icon: FileSpreadsheet, cat: "Laporan", run: setLap("rab"), enabled: hasProject },
  { id: "lap.rekap", title: "Laporan Rekapitulasi", short: "Rekapitulasi", icon: FileSpreadsheet, cat: "Laporan", run: setLap("rekap"), enabled: hasProject },
  { id: "lap.ahsp", title: "Laporan AHSP", short: "AHSP", icon: FileSpreadsheet, cat: "Laporan", run: setLap("ahsp"), enabled: hasProject },
  { id: "lap.vol", title: "Laporan Backup Volume", short: "Backup Volume", icon: FileSpreadsheet, cat: "Laporan", run: setLap("vol"), enabled: hasProject },
  { id: "lap.need", title: "Laporan Kebutuhan Sumber Daya", short: "Kebutuhan", icon: FileSpreadsheet, cat: "Laporan", run: setLap("need"), enabled: hasProject },
  { id: "lap.print", title: "Cetak / Simpan PDF", short: "Cetak / PDF", icon: Printer, keys: "Ctrl+P", cat: "Laporan", run: printReport, enabled: hasProject },
  { id: "lap.csv", title: "Ekspor RAB ke Excel (CSV)", short: "Ekspor Excel", icon: Download, cat: "Laporan", run: csvExport, enabled: hasProject },
);
// ---- Workspace & tampilan ----
PRESETS.forEach((p) => add({ id: `ws.${p.id}`, title: `Workspace ${p.name}`, short: p.name, icon: LayoutGrid, cat: "Workspace", tip: p.desc, run: () => switchWorkspace(p.id), checked: () => layoutStore.get().ws === p.id }));
add(
  { id: "ws.menu", title: "Pilih Workspace", short: "Workspace", icon: LayoutGrid, cat: "Workspace", run: () => undefined, menu: wsMenu, tip: "Ganti susunan panel. Data proyek dan pilihan pekerjaan tidak berubah." },
  { id: "ws.saveAs", title: "Simpan Workspace Sebagai…", short: "Simpan Sebagai", icon: LayoutTemplate, cat: "Workspace", run: saveAsDialog },
  { id: "ws.save", title: "Simpan Workspace", short: "Simpan", icon: Save, cat: "Workspace", run: () => { if (saveWorkspace()) toast("Workspace disimpan"); else saveAsDialog(); } },
  { id: "ws.rename", title: "Ganti Nama Workspace…", short: "Ganti Nama", icon: Pencil, cat: "Workspace", enabled: () => isCustomWs(layoutStore.get().ws),
    run: () => { const s = layoutStore.get(); openDialog({ title: "Ganti Nama Workspace", fields: [{ key: "name", label: "Nama", value: wsName(s) }], okLabel: "Ganti", onOk: (v) => renameWorkspace(s.ws, v.name) }); } },
  { id: "ws.delete", title: "Hapus Workspace Ini…", short: "Hapus", icon: Trash2, cat: "Workspace", enabled: () => isCustomWs(layoutStore.get().ws),
    run: () => { const s = layoutStore.get(); openDialog({ title: "Hapus Workspace", message: `Workspace "${wsName(s)}" akan dihapus. Data proyek tidak terpengaruh.`, danger: true, okLabel: "Hapus", onOk: () => deleteWorkspace(s.ws) }); } },
  { id: "ws.reset", title: "Reset Workspace", short: "Reset", icon: RotateCcw, cat: "Workspace", tip: "Kembalikan susunan workspace ini ke bawaan / versi tersimpan. Data proyek tidak berubah.", run: () => { resetWorkspace(); toast("Workspace direset — data proyek tidak berubah. Gunakan 'Pulihkan layout sebelumnya' untuk membatalkan."); } },
  { id: "ws.prev", title: "Pulihkan Layout Sebelumnya", short: "Pulihkan", icon: History, cat: "Workspace", run: () => { if (!restorePrevLayout()) toast("Tidak ada layout sebelumnya"); }, enabled: () => layoutStore.get().hist.length > 0 },
  { id: "ws.lock", title: "Kunci Layout", icon: Lock, cat: "Workspace", tip: "Mencegah panel tergeser tanpa sengaja", run: () => { const v = !layoutStore.get().locked; layoutStore.set({ locked: v }); toast(v ? "Layout dikunci — panel tidak dapat diseret" : "Kunci layout dilepas"); }, checked: () => layoutStore.get().locked },
  { id: "ws.rescue", title: "Tarik Kembali Panel Hilang", short: "Tarik Panel", icon: Locate, cat: "Workspace", tip: "Mengembalikan floating window ke dalam area kerja", run: () => { rescueFloats(); toast("Floating window dikembalikan ke area kerja"); } },
  { id: "view.panels", title: "Daftar Panel", short: "Panel", icon: FolderTree, cat: "Tampilan", run: () => undefined, menu: panelsMenu, tip: "Buka kembali panel yang tertutup", enabled: hasProject },
  { id: "view.max", title: "Maksimalkan / Restore Panel Aktif", short: "Maksimalkan", icon: Maximize2, keys: "Alt+Shift+Enter", cat: "Tampilan", run: () => toggleMaxPanel(layoutStore.get().focus), checked: () => !!getLayout()?.max, enabled: hasProject },
  { id: "view.ribbon", title: "Ciutkan / Tampilkan Ribbon", short: "Ciutkan Ribbon", icon: PanelTop, keys: "Ctrl+F1", cat: "Tampilan", run: () => layoutStore.set({ ribbonCollapsed: !layoutStore.get().ribbonCollapsed }), checked: () => layoutStore.get().ribbonCollapsed },
  { id: "view.palette", title: "Cari Perintah", short: "Cari Perintah", icon: CmdIcon, keys: "Ctrl+K", cat: "Tampilan", run: () => appStore.set({ palette: true }) },
  { id: "help.open", title: "Bantuan & Panduan", short: "Bantuan", icon: BookOpen, cat: "Bantuan", run: () => (hasProject() ? openPanel("doc.bantuan") : toast("Buka proyek terlebih dahulu")) },
);

export const COMMANDS = list;
export const CMD = new Map(list.map((c) => [c.id, c]));
export const runCmd = (id: string) => {
  const c = CMD.get(id);
  if (c && (!c.enabled || c.enabled())) c.run();
};
export const pkeyUnused = pkey;
