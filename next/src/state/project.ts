"use client";
// PROJECT STATE — satu sumber data proyek. Terpisah total dari Layout State dan Document State.
import { baseName, isDesktop, pickProjectFile, readProjectFile, writeProjectFileAtomic } from "@/adapters/desktop";
import { createStore, uid, useStore } from "@/core/store";
import { buildSample, defaultInfo, emptyProject, SAMPLE_ID } from "@/data/sample";
import { compute, withProgressAt, type Computed } from "@/domain/compute";
import type { LogEntry, Project, ProjectInfo, VolRow, WorkItem } from "@/domain/types";

interface Snap {
  label: string;
  project: Project;
}
export interface ProjState {
  projects: Record<string, Project>;
  order: string[];
  activeId: string | null;
  dirty: Record<string, number>;
  savedAt: Record<string, number>;
  /** Path berkas .trnext.json terakhir per proyek pada mode desktop Tauri (di luar skema bisnis Project). */
  filePaths?: Record<string, string>;
  log: LogEntry[];
  undo: Snap[];
  redo: Snap[];
}

export interface DesktopSaveEntry {
  status: "idle" | "saving" | "ok" | "cancelled" | "failed";
  path?: string;
  at?: number;
  rev?: number;
  sha256?: string;
  error?: string;
}

/** Status simpan berkas disk (hanya transien di memori sesi; tidak ditulis ke localStorage). */
export const desktopSaveStore = createStore<{ byId: Record<string, DesktopSaveEntry> }>({ byId: {} });
export const useDesktopSave = (id: string | null) =>
  useStore(desktopSaveStore, (s) => (id ? s.byId[id] : undefined));

function setDesktopSave(id: string, entry: DesktopSaveEntry) {
  const cur = desktopSaveStore.get().byId;
  desktopSaveStore.set({ byId: { ...cur, [id]: entry } });
}

/** True bila proyek memiliki minimal satu entri jadwal aktivitas. */
export function hasSchedule(p: Project | null | undefined): boolean {
  return !!p && Object.keys(p.sched ?? {}).length > 0;
}

function init(): ProjState {
  const s = buildSample();
  const e = emptyProject("P-KOSONG", "Proyek Kosong (uji pengguna baru)", "", false);
  return { projects: { [s.id]: s, [e.id]: e }, order: [s.id, e.id], activeId: s.id, dirty: {}, savedAt: { [s.id]: Date.now(), [e.id]: Date.now() }, log: [], undo: [], redo: [] };
}

/** Versi skema data proyek. */
export const SCHEMA = 6;
const PROJECT_KEY = "tr.project.v1";
export const projectStore = createStore<ProjState>(init(), PROJECT_KEY, (s) => {
  const { undo: _u, redo: _r, ...rest } = s;
  void _u;
  void _r;
  return rest;
});

export const getProject = (): Project | null => {
  const s = projectStore.get();
  return s.activeId ? (s.projects[s.activeId] ?? null) : null;
};
export const useProject = () => useStore(projectStore, (s) => (s.activeId ? (s.projects[s.activeId] ?? null) : null));
export function useComputed(): Computed | null {
  const p = useProject();
  return p ? compute(p) : null;
}
export const getComputed = (): Computed | null => {
  const p = getProject();
  return p ? compute(p) : null;
};
export const newItemId = () => `WI-${uid("").toUpperCase()}`;

export function mutate(label: string, fn: (p: Project) => Project, itemId?: string) {
  const s = projectStore.get();
  const p = getProject();
  if (!p) return;
  const np = fn(p);
  if (np === p) return;
  projectStore.set({
    projects: { ...s.projects, [p.id]: np },
    undo: [...s.undo.slice(-59), { label, project: p }],
    redo: [],
    dirty: { ...s.dirty, [p.id]: (s.dirty[p.id] ?? 0) + 1 },
    log: [{ t: Date.now(), pid: p.id, label, itemId }, ...s.log].slice(0, 300),
  });
  const ds = desktopSaveStore.get().byId[p.id];
  if (ds && (ds.status === "cancelled" || ds.status === "failed")) {
    setDesktopSave(p.id, { ...ds, status: "idle", error: undefined });
  }
}

function timeTravel(dir: "undo" | "redo") {
  const s = projectStore.get();
  const from = dir === "undo" ? s.undo : s.redo;
  const snap = from[from.length - 1];
  if (!snap) return null;
  const cur = s.projects[snap.project.id];
  if (!cur) return null;
  const other = [...(dir === "undo" ? s.redo : s.undo), { label: snap.label, project: cur }];
  projectStore.set({
    projects: { ...s.projects, [cur.id]: snap.project },
    undo: dir === "undo" ? from.slice(0, -1) : other,
    redo: dir === "undo" ? other : from.slice(0, -1),
    dirty: { ...s.dirty, [cur.id]: (s.dirty[cur.id] ?? 0) + 1 },
    log: [{ t: Date.now(), pid: cur.id, label: `${dir === "undo" ? "Urungkan" : "Ulangi"}: ${snap.label}` }, ...s.log].slice(0, 300),
  });
  return snap.label;
}
export const undo = () => timeTravel("undo");
export const redo = () => timeTravel("redo");

export function updateItem(id: string, patch: Partial<WorkItem>, label: string) {
  mutate(label, (p) => ({ ...p, items: p.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }), id);
}

const blockEnd = (items: WorkItem[], i: number) => {
  let j = i + 1;
  while (j < items.length && items[j].level > items[i].level) j++;
  return j;
};

export function addRow(kind: "bab" | "sub" | "item", refId: string | null, initItem?: Partial<WorkItem>): string | null {
  const p = getProject();
  if (!p) return null;
  const items = p.items;
  const idx = refId ? items.findIndex((i) => i.id === refId) : -1;
  const ref = idx >= 0 ? items[idx] : null;
  let at = items.length;
  let level = 0;
  if (kind === "bab") {
    if (ref) {
      let i = idx;
      while (i > 0 && items[i].level > 0) i--;
      at = blockEnd(items, i);
    }
  } else if (ref) {
    if (ref.type === "group") {
      at = blockEnd(items, idx);
      level = ref.level + 1;
    } else {
      at = idx + 1;
      level = ref.level;
    }
  }
  const id = newItemId();
  const it: WorkItem =
    kind === "item"
      ? { id, level, type: "item", name: "", unit: "", qty: 0, ...initItem }
      : { id, level, type: "group", name: kind === "bab" ? "PEKERJAAN BARU" : "Sub pekerjaan baru", ...initItem };
  const label = kind === "item" ? "Tambah pekerjaan" : kind === "bab" ? "Tambah bab" : "Tambah sub bab";
  mutate(label, (pp) => ({ ...pp, items: [...items.slice(0, at), it, ...items.slice(at)] }), id);
  return id;
}

export function addRowsAfter(refId: string | null, list: Partial<WorkItem>[]) {
  const p = getProject();
  if (!p || !list.length) return;
  const items = p.items;
  const idx = refId ? items.findIndex((i) => i.id === refId) : -1;
  const ref = idx >= 0 ? items[idx] : null;
  const at = ref ? (ref.type === "group" ? blockEnd(items, idx) : idx + 1) : items.length;
  const level = ref ? (ref.type === "group" ? ref.level + 1 : ref.level) : 0;
  const news: WorkItem[] = list.map((l) => ({ id: newItemId(), level, type: "item", name: "", unit: "", qty: 0, ...l }));
  mutate(`Tempel ${news.length} baris`, (pp) => ({ ...pp, items: [...items.slice(0, at), ...news, ...items.slice(at)] }));
}

/** Menghapus banyak baris sebagai SATU transaksi (kelompok beserta anaknya). Mengembalikan id baris pengganti seleksi. */
export function deleteRows(ids: string[]): string | null {
  const p = getProject();
  if (!p || !ids.length) return null;
  const set = new Set(ids);
  const items = p.items;
  const blocks: { start: number; end: number }[] = [];
  let i = 0;
  while (i < items.length) {
    if (set.has(items[i].id)) {
      const end = items[i].type === "group" ? blockEnd(items, i) : i + 1;
      blocks.push({ start: i, end });
      i = end;
    } else i++;
  }
  if (!blocks.length) return null;
  const removed = blocks.reduce((s2, b) => s2 + (b.end - b.start), 0);
  const lastEnd = Math.max(...blocks.map((b) => b.end));
  const next = items[lastEnd]?.id ?? items[blocks[0].start - 1]?.id ?? null;
  const out: WorkItem[] = [];
  let cursor = 0;
  for (const { start, end } of blocks) {
    for (let k = cursor; k < start; k++) out.push(items[k]);
    cursor = end;
  }
  for (let k = cursor; k < items.length; k++) out.push(items[k]);
  mutate(`Hapus ${removed} baris`, (pp) => ({ ...pp, items: out }));
  return next;
}

/** Menghapus baris (beserta isi kelompok). Mengembalikan id baris pengganti seleksi. */
export function deleteRow(id: string): string | null {
  const p = getProject();
  if (!p) return null;
  const i = p.items.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const j = p.items[i].type === "group" ? blockEnd(p.items, i) : i + 1;
  const next = p.items[j]?.id ?? p.items[i - 1]?.id ?? null;
  const n = j - i;
  mutate(n > 1 ? `Hapus kelompok (${n} baris)` : "Hapus baris", (pp) => ({ ...pp, items: [...pp.items.slice(0, i), ...pp.items.slice(j)] }));
  return next;
}

export function moveRow(id: string, dir: -1 | 1): boolean {
  const p = getProject();
  if (!p) return false;
  const items = p.items;
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const lvl = items[i].level;
  const j = items[i].type === "group" ? blockEnd(items, i) : i + 1;
  let out: WorkItem[];
  if (dir < 0) {
    let k = i - 1;
    while (k >= 0 && items[k].level > lvl) k--;
    if (k < 0 || items[k].level < lvl) return false;
    out = [...items.slice(0, k), ...items.slice(i, j), ...items.slice(k, i), ...items.slice(j)];
  } else {
    if (j >= items.length || items[j].level !== lvl) return false;
    const e = items[j].type === "group" ? blockEnd(items, j) : j + 1;
    out = [...items.slice(0, i), ...items.slice(j, e), ...items.slice(i, j), ...items.slice(e)];
  }
  mutate(dir < 0 ? "Pindah baris ke atas" : "Pindah baris ke bawah", (pp) => ({ ...pp, items: out }), id);
  return true;
}

export function indentRow(id: string, d: -1 | 1): boolean {
  const p = getProject();
  if (!p) return false;
  const items = p.items;
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const nl = items[i].level + d;
  if (nl < 0) return false;
  if (nl > 0) {
    let k = i - 1;
    while (k >= 0 && items[k].level >= nl) k--;
    if (k < 0 || items[k].type !== "group" || items[k].level !== nl - 1) return false;
  }
  const j = items[i].type === "group" ? blockEnd(items, i) : i + 1;
  mutate(d > 0 ? "Turunkan tingkat" : "Naikkan tingkat", (pp) => ({ ...pp, items: pp.items.map((it, x) => (x >= i && x < j ? { ...it, level: it.level + d } : it)) }), id);
  return true;
}

/**
 * Tandai baris volume sebagai MANUAL: buang penanda `src: "bim"`.
 * Baris yang disentuh manual tidak lagi murni hasil model, sehingga
 * `isProtectedVolume`/`planBimSync` (adapters/bim) melindunginya dari
 * sinkronisasi BIM berikutnya. Kunci `src` dihilangkan (bukan di-undefined-kan)
 * agar hilang juga setelah serialisasi/reload.
 */
export function manualVolRow(r: VolRow): VolRow {
  const { src: _drop, ...rest } = r;
  void _drop;
  return rest;
}

const volParamsDiffer = (a: VolRow, b: VolRow) =>
  a.ket !== b.ket || a.kind !== b.kind || a.n !== b.n || a.p !== b.p || a.l !== b.l || a.l2 !== b.l2 || a.t !== b.t || a.k !== b.k;

/**
 * Jalur resmi edit volume MANUAL (panel Rincian Volume, kalkulator, tambah baris).
 * Sinkronisasi BIM tidak melewati fungsi ini — bimCenter menulis langsung via
 * `mutate` + `volRowsFor` (src "bim" tetap murni di sana).
 * Penjaga di sini: baris `src: "bim"` yang parameternya diubah, atau baris BIM
 * yang dihapus dari susunan, otomatis menjadi manual (src dibuang) sehingga
 * tidak tertimpa refresh/sinkron BIM. Baris BIM yang tidak berubah dipertahankan.
 */
export function setVolRows(itemId: string, rows: VolRow[], label: string) {
  const cur = getProject()?.items.find((it) => it.id === itemId)?.vol ?? [];
  const curById = new Map(cur.map((r) => [r.id, r]));
  const keptIds = new Set(rows.map((r) => r.id));
  const removedBimRow = cur.some((r) => r.src === "bim" && !keptIds.has(r.id));
  const guarded = rows.map((r) => {
    const old = curById.get(r.id);
    const edited = !!old && old.src === "bim" && volParamsDiffer(old, r);
    return edited || (removedBimRow && r.src === "bim") ? manualVolRow(r) : r;
  });
  updateItem(itemId, { vol: guarded }, label);
}
export function setNote(itemId: string, text: string) {
  mutate("Simpan catatan", (p) => ({ ...p, notes: { ...p.notes, [itemId]: text } }), itemId);
}
/** Progres panel lama kini menulis ke register opname pada minggu laporan (p.info.minggu secara default).
 *  Entri terappend terakhir sehingga menang atas opname minggu yang sama; p.prog lama tidak ditulis balik
 *  agar tetap menjadi fallback tampilan minggu-minggu sebelum entri tersebut. */
export function setProgress(id: string, v: number, week?: number) {
  mutate("Ubah progres aktivitas", (p) => withProgressAt(p, id, v, week, "Diubah dari panel progres", `OP-${uid("").toUpperCase()}`), id);
}
export function setInfo(patch: Partial<ProjectInfo>) {
  mutate("Ubah informasi proyek", (p) => ({ ...p, info: { ...p.info, ...patch } }));
}

export interface BenchResult {
  items: number;
  buildMs: number;
  firstComputeMs: number;
  recomputeMs: number;
  sizeKB: number;
}
/** Proyek sintetis untuk pengujian performa (tidak disimpan ke localStorage sebelum diminta). */
export function makeBenchProject(nItems: number): Project {
  let seq = 0;
  const id = () => `B${String(++seq).padStart(6, "0")}`;
  const seed = (i: number) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
  const items: WorkItem[] = [];
  const perBab = 250;
  let made = 0;
  const babs = Math.ceil(nItems / perBab);
  for (let b = 0; b < babs && made < nItems; b++) {
    items.push({ id: id(), level: 0, type: "group", name: `PEKERJAAN UJI ${String(b + 1).padStart(3, "0")}` });
    for (let i = 0; i < perBab && made < nItems; i++, made++) {
      items.push({
        id: id(),
        level: 1,
        type: "item",
        name: `Pekerjaan uji ${made + 1} — pekerjaan struktur gedung contoh ${String(made % 97)}`,
        unit: ["m³", "m²", "kg", "m'"][made % 4],
        qty: Math.round((0.5 + seed(made) * 30) * 4) / 4,
        price: Math.round(120000 * (0.5 + seed(made + 7) * 20)),
      });
    }
  }
  return {
    id: `P-BENCH${Date.now().toString(36).toUpperCase()}`,
    info: { ...defaultInfo(`BENCH ${nItems} pekerjaan`, "Sintetis"), schema: SCHEMA },
    items,
    notes: {},
    sched: {},
    prog: {},
    act: {},
    hasModel: false,
  };
}

/** Menjadikan proyek uji skala besar aktif (dipakai benchmark & TES 10). Tidak otomatis dipersist lama. */
export function loadBenchProject(nItems: number): string {
  const p = makeBenchProject(nItems);
  const s = projectStore.get();
  projectStore.set({
    projects: { ...s.projects, BENCH: p },
    order: ["BENCH", ...s.order.filter((x) => x !== "BENCH" && !x.startsWith("BENCH-"))].map((x) => x),
    activeId: "BENCH",
    dirty: { ...s.dirty, BENCH: 0 },
    savedAt: { ...s.savedAt, BENCH: Date.now() },
    log: s.log,
    undo: [],
    redo: [],
  });
  return p.id;
}
export function runBench(nItems: number): BenchResult {
  const t0 = performance.now();
  const p = makeBenchProject(nItems);
  const sizeKB = Math.round(JSON.stringify(p).length / 1024);
  const t1 = performance.now();
  compute(p); // compute pertama — sekaligus mengisi cache WeakMap
  const t2 = performance.now();
  const c2 = compute(JSON.parse(JSON.stringify(p)) as Project); // objek baru → paksa hitung ulang, bukan cache
  const t3 = performance.now();
  void c2;
  return { items: p.items.length, buildMs: Math.round(t1 - t0), firstComputeMs: Math.round(t2 - t1), recomputeMs: Math.round(t3 - t2), sizeKB };
}

/** String persis seperti yang ditulis store (pick tanpa undo/redo). Harus selalu sinkron dengan pick di createStore di atas. */
function projectPayloadString(s: ProjState = projectStore.get()): string {
  const { undo: _u, redo: _r, ...rest } = s;
  void _u;
  void _r;
  return JSON.stringify(rest);
}

/** Verifikasi penuh: isi localStorage dibaca kembali dan cocok dengan state saat ini. */
export function verifyProjectPersisted(): boolean {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (raw === null) return false;
    if (raw === projectPayloadString()) return true;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const s = projectStore.get();
    return (
      parsed.activeId === s.activeId &&
      JSON.stringify(parsed.projects) === JSON.stringify(s.projects) &&
      JSON.stringify(parsed.order) === JSON.stringify(s.order)
    );
  } catch {
    return false;
  }
}

/** Flush sinkron lalu verifikasi baca-balik; true hanya bila status store "ok" DAN isi cocok. */
function flushProjectVerified(): boolean {
  projectStore.flush();
  return projectStore.persistState().status === "ok" && verifyProjectPersisted();
}

/**
 * Menyimpan proyek aktif sekarang juga. Terlebih dahulu penanda dirty/savedAt
 * dipasang pada state yang ditulis, lalu flush diverifikasi penuh (status store
 * "ok" + isi terbaca cocok). Bila gagal, penanda dikembalikan seperti semula
 * sehingga tidak ada klaim tersimpan sebelum terverifikasi.
 */
export function saveProjectNow(): { ok: boolean; message: string } {
  const s0 = projectStore.get();
  if (!s0.activeId) return { ok: false, message: "Tidak ada proyek aktif" };
  const id = s0.activeId;
  const prevDirty = s0.dirty[id] ?? 0;
  const prevSavedAt = s0.savedAt[id];
  projectStore.set({ dirty: { ...s0.dirty, [id]: 0 }, savedAt: { ...s0.savedAt, [id]: Date.now() } });
  if (flushProjectVerified()) return { ok: true, message: "Proyek tersimpan dan terverifikasi di browser" };
  const err = projectStore.persistState().error;
  const cur = projectStore.get();
  const savedAt = { ...cur.savedAt };
  if (prevSavedAt === undefined) delete savedAt[id];
  else savedAt[id] = prevSavedAt;
  projectStore.set({ dirty: { ...cur.dirty, [id]: prevDirty }, savedAt });
  projectStore.flush();
  return { ok: false, message: `Penyimpanan gagal terverifikasi${err ? `: ${err}` : ""} — perubahan belum ditandai tersimpan` };
}

// ---------- Ekspor / impor berkas proyek simulasi ----------
export interface ImportResult {
  ok: boolean;
  message: string;
  projectId?: string;
  warnings?: string[];
  cancelled?: boolean;
  path?: string;
}

export function defaultProjectFileName(p: Project): string {
  return `${p.info.name.replace(/[^\w\- ]+/g, "").trim() || "Proyek"}.trnext.json`;
}

export function serializeProjectPayload(p: Project): string {
  const payload = {
    app: "Titik Rancang Estimator NEXT",
    schema: SCHEMA,
    exportedAt: new Date().toISOString(),
    generator: "Next Putaran 6",
    note: "Format simulasi — bukan berkas .tre3 produksi",
    project: { ...p, info: { ...p.info, schema: SCHEMA } },
  };
  return JSON.stringify(payload, null, 1);
}

export function exportProjectFile(): boolean {
  const p = getProject();
  if (!p) return false;
  let url = "";
  try {
    const blob = new Blob([serializeProjectPayload(p)], { type: "application/json" });
    if (blob.size === 0) return false;
    url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = defaultProjectFileName(p);
    document.body.appendChild(a);
    try {
      a.click();
    } finally {
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    // Browser tidak memberi konfirmasi unduhan selesai; true berarti berkas
    // berhasil dibuat dan diserahkan ke browser tanpa error.
    return true;
  } catch {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* abaikan */
      }
    }
    return false;
  }
}

export interface DesktopSaveResult {
  status: "ok" | "cancelled" | "failed" | "busy" | "unavailable";
  message: string;
  path?: string;
  sha256?: string;
  rev?: number;
}

let inFlightSave = false;

/**
 * Menyimpan proyek aktif secara atomik ke berkas `.trnext.json` di disk (khusus shell Tauri).
 * Menjaga A17/A18/A19:
 * - satu penulisan dalam satu waktu (cegah balapan klik ganda / Enter+Ctrl+S),
 * - batal dialog dikembalikan sebagai "cancelled" (bukan gagal), tidak ada berkas ditulis,
 * - penanda dirty hanya di-nol-kan setelah hash baca-balik terverifikasi cocok,
 * - bila ada mutasi baru saat penulisan sedang berlangsung, selisih dirty tetap dipertahankan.
 */
export async function saveProjectDesktop(opts?: { saveAs?: boolean; explicitPath?: string }): Promise<DesktopSaveResult> {
  if (!isDesktop()) return { status: "unavailable", message: "Mode desktop tidak aktif" };
  if (inFlightSave) return { status: "busy", message: "Penyimpanan sebelumnya masih berjalan — tunggu selesai" };
  const s0 = projectStore.get();
  const p0 = getProject();
  if (!s0.activeId || !p0) return { status: "failed", message: "Tidak ada proyek aktif" };
  const id = s0.activeId;
  const existingPath = s0.filePaths?.[id];
  const prevEntry = desktopSaveStore.get().byId[id];

  inFlightSave = true;
  try {
    let targetPath = opts?.explicitPath;
    if (!targetPath) {
      if (opts?.saveAs || !existingPath) {
        const picked = await pickProjectFile("save", defaultProjectFileName(p0));
        if (picked.status === "cancelled") {
          setDesktopSave(id, { ...prevEntry, status: "cancelled", path: existingPath ?? prevEntry?.path, error: undefined });
          return { status: "cancelled", message: "Penyimpanan dibatalkan — tidak ada berkas yang diubah" };
        }
        if (picked.status !== "ok") {
          setDesktopSave(id, { ...prevEntry, status: "failed", path: existingPath ?? prevEntry?.path, error: picked.message });
          return { status: "failed", message: picked.message };
        }
        targetPath = picked.path;
      } else {
        targetPath = existingPath;
      }
    }

    // Ambil snapshot terbaru tepat sebelum serialisasi.
    const snap = projectStore.get();
    const proj = snap.projects[id];
    if (!proj) return { status: "failed", message: "Proyek tidak lagi ditemukan" };
    const snapDirty = snap.dirty[id] ?? 0;
    const content = serializeProjectPayload(proj);
    setDesktopSave(id, { ...prevEntry, status: "saving", path: targetPath, error: undefined });

    const res = await writeProjectFileAtomic(targetPath, content);
    if (res.status !== "ok") {
      setDesktopSave(id, { ...prevEntry, status: "failed", path: targetPath, error: res.message });
      return { status: "failed", message: res.message, path: targetPath };
    }

    // Verifikasi berhasil — perbarui filePaths, savedAt, dan dirty (hanya buang delta yang sudah tertulis).
    const cur = projectStore.get();
    const curDirty = cur.dirty[id] ?? 0;
    const remainingDirty = Math.max(0, curDirty - snapDirty);
    const rev = (prevEntry?.rev ?? 0) + 1;
    projectStore.set({
      filePaths: { ...(cur.filePaths ?? {}), [id]: res.path },
      savedAt: { ...cur.savedAt, [id]: res.savedAtMs },
      dirty: { ...cur.dirty, [id]: remainingDirty },
    });
    projectStore.flush();
    setDesktopSave(id, { status: "ok", path: res.path, at: res.savedAtMs, rev, sha256: res.sha256, error: undefined });
    return {
      status: "ok",
      message: `Tersimpan & terverifikasi ke ${baseName(res.path)} (revisi #${rev})`,
      path: res.path,
      sha256: res.sha256,
      rev,
    };
  } finally {
    inFlightSave = false;
  }
}

const VALID_KINDS = new Set(["n", "p", "pl", "plt", "trap", "keliling", "sisi2", "balok3", "faktor"]);
const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function validateImported(raw: unknown): { project: Project; warnings: string[] } | string {
  if (typeof raw !== "object" || raw === null) return "Berkas bukan objek JSON yang dikenali";
  const o = raw as Record<string, unknown>;
  const proj = (o.project ?? o) as Record<string, unknown>;
  if (typeof proj !== "object" || proj === null) return "Berkas tidak berisi proyek";
  const schema = o.schema ?? proj.schema ?? o.schemaVersion;
  if (typeof schema === "number" && schema > SCHEMA) return `Versi skema proyek (${schema}) lebih baru dari yang didukung prototipe ini (${SCHEMA})`;
  if (!Array.isArray(proj.items)) return "Daftar pekerjaan (items) tidak ditemukan atau rusak";
  if (proj.items.length > 200000) return `Terlalu banyak pekerjaan (${proj.items.length}) — batasi 200.000 baris`;
  const warnings: string[] = [];
  const seen = new Map<string, number>();
  const items: WorkItem[] = [];
  for (const [i, rawIt] of proj.items.entries()) {
    if (typeof rawIt !== "object" || rawIt === null) {
      warnings.push(`Baris ${i + 1}: bukan objek — dilewati`);
      continue;
    }
    const it = rawIt as Record<string, unknown>;
    const type = it.type === "group" ? "group" : it.type === "item" ? "item" : null;
    if (!type) {
      warnings.push(`Baris ${i + 1}: jenis baris tidak dikenal — dilewati`);
      continue;
    }
    let id = str(it.id) || `IMP-${i}`;
    if (seen.has(id)) {
      const n = seen.get(id)! + 1;
      seen.set(id, n);
      const nidv = `${id}#${n}`;
      warnings.push(`Baris ${i + 1}: ID ganda "${id}" → diubah menjadi "${nidv}"`);
      id = nidv;
    } else seen.set(id, 1);
    const level = Math.max(0, Math.min(9, Math.round(num(it.level, 0))));
    if (num(it.level, 0) !== level) warnings.push(`Baris ${i + 1}: tingkat (level) tidak wajar → dikoreksi menjadi ${level}`);
    const out: WorkItem = { id, level, type, name: str(it.name) };
    if (type === "item") {
      out.unit = str(it.unit);
      if (it.ahsp) out.ahsp = str(it.ahsp);
      if (typeof it.price === "number" && isFinite(it.price)) out.price = it.price;
      if (typeof it.priceExpr === "string") out.priceExpr = it.priceExpr;
      if (typeof it.qty === "number" && isFinite(it.qty)) out.qty = it.qty;
      if (typeof it.qtyExpr === "string") out.qtyExpr = it.qtyExpr;
      if (typeof it.code === "string") out.code = it.code;
      if (typeof it.loc === "string") out.loc = it.loc;
      if (typeof it.cat === "string") out.cat = it.cat;
      // Sumber kanonis (K2 L91): token [NONPPN] pada source wajib bertahan pulih/impor.
      if (typeof it.source === "string") out.source = it.source;
      if (Array.isArray(it.vol)) {
        out.vol = it.vol.flatMap((vr): VolRow[] => {
          if (typeof vr !== "object" || vr === null) return [];
          const v = vr as Record<string, unknown>;
          if (!VALID_KINDS.has(str(v.kind))) return [];
          const row: VolRow = { id: str(v.id) || `${id}-v${Math.random().toString(36).slice(2, 7)}`, ket: str(v.ket), kind: str(v.kind) as VolRow["kind"], n: num(v.n, 0) };
          for (const k of ["p", "l", "l2", "t", "k"] as const) {
            const val = v[k];
            if (typeof val === "number" && isFinite(val)) row[k] = val;
          }
          if (v.src === "bim") row.src = "bim";
          return [row];
        });
      }
      if (it.el && typeof it.el === "object") {
        const el = it.el as Record<string, unknown>;
        if (el.cat) out.el = { cat: str(el.cat), type: str(el.type) || undefined, level: str(el.level) || undefined };
        if (it.measure === "beton" || it.measure === "bekisting" || it.measure === "besi") out.measure = it.measure;
      }
    }
    items.push(out);
  }
  const infoIn = (proj.info ?? {}) as Record<string, unknown>;
  const info = defaultInfo(str(infoIn.name) || "Proyek Impor", str(infoIn.lokasi));
  const clampPct = (v: unknown, d: number) => Math.max(0, Math.min(100, num(v, d)));
  info.schema = SCHEMA;
  info.tahun = Math.round(num(infoIn.tahun, info.tahun));
  info.overhead = clampPct(infoIn.overhead, info.overhead);
  info.profit = clampPct(infoIn.profit, info.profit);
  info.ppn = clampPct(infoIn.ppn, info.ppn);
  info.durasi = Math.max(1, Math.round(num(infoIn.durasi, info.durasi)));
  info.minggu = Math.max(0, Math.round(num(infoIn.minggu, 0)));
  info.luas = Math.max(0, num(infoIn.luas, 0));
  info.lantai = Math.max(1, Math.round(num(infoIn.lantai, 1)));
  info.pemilik = str(infoIn.pemilik);
  info.sumberHarga = str(infoIn.sumberHarga) || info.sumberHarga;
  info.acuan = str(infoIn.acuan) || info.acuan;
  info.priceBookId = str(infoIn.priceBookId) || undefined;
  if (typeof infoIn.rounding === "number" && isFinite(infoIn.rounding) && infoIn.rounding >= 0) info.rounding = infoIn.rounding;
  if (typeof infoIn.roundDown === "boolean") info.roundDown = infoIn.roundDown;
  // Pin snapshot proyek (L41/L95) wajib bertahan pulih/impor — tanpa ini isolasi master lepas diam-diam.
  let snapshotProyek: Project["snapshotProyek"];
  const sp = proj.snapshotProyek as Record<string, unknown> | undefined;
  if (sp && typeof sp === "object" && Array.isArray(sp.hargaEfektif)) {
    const numOr = (v: unknown, dflt: number) => (typeof v === "number" && isFinite(v) ? v : dflt);
    const entries = (sp.hargaEfektif as unknown[]).slice(0, 100000).flatMap((rawE): Project["snapshotProyek"] extends { hargaEfektif: (infer E)[] } ? E[] : never[] => {
      if (!rawE || typeof rawE !== "object") return [];
      const e = rawE as Record<string, unknown>;
      const resourceId = str(e.resourceId);
      if (!resourceId || typeof e.hargaEfektif !== "number" || !isFinite(e.hargaEfektif)) return [];
      return [{
        resourceId,
        datasetId: str(e.datasetId) || str(sp.datasetId),
        versiDataset: str(e.versiDataset) || str(sp.versiDatasetDipin),
        satuan: str(e.satuan),
        hargaDasarSaatPin: numOr(e.hargaDasarSaatPin, 0),
        faktorSaatPin: numOr(e.faktorSaatPin, 1),
        hargaEfektif: e.hargaEfektif as number,
        statusVerifikasiSaatPin: str(e.statusVerifikasiSaatPin) || "belum-diverifikasi",
      }] as never[];
    });
    const faktorSaatPin = numOr(sp.faktorSaatPin, 0);
    if (entries.length && str(sp.datasetId) && str(sp.versiDatasetDipin) && str(sp.priceBookId) && faktorSaatPin > 0 && str(sp.hashSnapshot)) {
      snapshotProyek = {
        datasetId: str(sp.datasetId), versiDatasetDipin: str(sp.versiDatasetDipin), priceBookId: str(sp.priceBookId),
        faktorSaatPin, schemaVersion: str(sp.schemaVersion) || "1.0.0", hargaEfektif: entries,
        dikunciPada: str(sp.dikunciPada), hashSnapshot: str(sp.hashSnapshot),
      };
    } else {
      warnings.push("snapshotProyek tidak sah/tidak lengkap — pin harga diabaikan (proyek mengikuti master hidup)");
    }
  }
  const pid = `P-${uid("").toUpperCase()}`;
  const notes = (proj.notes && typeof proj.notes === "object" ? (proj.notes as Record<string, string>) : {}) ?? {};
  const arr=(x:unknown)=>Array.isArray(x)?x.slice(0,100000):undefined;
  return { project: { ...emptyProject(pid, info.name, info.lokasi, false), info, items, notes, sched: (proj.sched as Project["sched"]) ?? {}, prog: (proj.prog as Project["prog"]) ?? {}, act: (proj.act as Project["act"]) ?? {}, hasModel: proj.hasModel === true, sample: false,
    priceOv:(proj.priceOv as Project["priceOv"])??undefined, snapshotProyek, customResources:arr(proj.customResources) as Project["customResources"], customAhsp:arr(proj.customAhsp) as Project["customAhsp"], bbs:arr(proj.bbs) as Project["bbs"],
    bim:(proj.bim as Project["bim"])??undefined, schedule:(proj.schedule as Project["schedule"])??undefined, commercial:(proj.commercial as Project["commercial"])??undefined }, warnings };
}

/**
 * Mengimpor berkas proyek simulasi sebagai PROYEK BARU (tidak menimpa proyek lain).
 * Backup proyek lain dicoba ditulis dan diverifikasi lebih dulu; hasilnya dilaporkan
 * apa adanya. Impor hanya dilaporkan berhasil bila hasil persist terverifikasi —
 * bila tidak, perubahan di-rollback dan tidak ada yang berubah.
 */
export async function importProjectFile(file: File): Promise<ImportResult> {
  return importProjectText(await file.text());
}

/**
 * Memvalidasi dan mengimpor teks JSON proyek sebagai PROYEK BARU (tidak menimpa proyek lain).
 * Dipakai bersama oleh jalur browser (File input) dan jalur desktop (IPC next_project_read).
 */
export async function importProjectText(rawText: string, opts?: { sourcePath?: string; sha256?: string }): Promise<ImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, message: "Berkas bukan JSON yang valid — tidak ada yang diimpor" };
  }
  const v = validateImported(parsed);
  if (typeof v === "string") return { ok: false, message: v };
  let backupKey = `tr.backup.${Date.now()}`;
  let backupOk = false;
  let backupErr = "gagal";
  try {
    // Dua impor pada milidetik yang sama tidak boleh saling menimpa cadangan.
    while (localStorage.getItem(backupKey) !== null) backupKey = `tr.backup.${Number(backupKey.split(".").pop()) + 1}`;
    const bs = projectStore.get();
    const payload = JSON.stringify({ schema: SCHEMA, savedAt: Date.now(), projects: bs.projects, order: bs.order, activeId: bs.activeId });
    localStorage.setItem(backupKey, payload);
    if (localStorage.getItem(backupKey) !== payload) throw new Error("verifikasi cadangan gagal");
    backupOk = true;
    try {
      const list = Object.keys(localStorage).filter((k) => k.startsWith("tr.backup.")).sort();
      while (list.length > 3) localStorage.removeItem(list.shift() as string);
    } catch {
      /* pemangkasan cadangan lama bersifat terbaik setelah backup baru terverifikasi */
    }
  } catch (e) {
    backupErr = e instanceof Error ? e.message : "gagal";
    try {
      localStorage.removeItem(backupKey);
    } catch {
      /* abaikan */
    }
  }
  const s = projectStore.get();
  const np = v.project;
  const filePaths = opts?.sourcePath ? { ...(s.filePaths ?? {}), [np.id]: opts.sourcePath } : s.filePaths;
  projectStore.set({ projects: { ...s.projects, [np.id]: np }, order: [np.id, ...s.order], activeId: np.id, undo: [], redo: [], savedAt: { ...s.savedAt, [np.id]: Date.now() }, filePaths, log: s.log });
  if (!flushProjectVerified()) {
    const err = projectStore.persistState().error;
    projectStore.set({ projects: s.projects, order: s.order, activeId: s.activeId, savedAt: s.savedAt, dirty: s.dirty, filePaths: s.filePaths, log: s.log, undo: [], redo: [] });
    projectStore.flush();
    return { ok: false, message: `Impor dibatalkan: proyek tidak dapat disimpan terverifikasi${err ? ` (${err})` : ""} — tidak ada yang berubah`, warnings: v.warnings };
  }
  if (opts?.sourcePath) {
    setDesktopSave(np.id, { status: "ok", path: opts.sourcePath, at: Date.now(), rev: 1, sha256: opts.sha256 });
  }
  return {
    ok: true,
    message: opts?.sourcePath
      ? `"${np.info.name}" dibuka dari ${baseName(opts.sourcePath)} (${np.items.length} baris).`
      : `"${np.info.name}" diimpor sebagai proyek baru (${np.items.length} baris). ${
          backupOk ? "Backup proyek lain tersimpan dan terverifikasi sebelum impor." : `PERINGATAN: backup otomatis gagal (${backupErr}) — tidak ada cadangan baru sebelum impor.`
        }`,
    projectId: np.id,
    path: opts?.sourcePath,
    warnings: v.warnings,
  };
}

/** Membuka berkas proyek `.trnext.json` melalui dialog OS + IPC terverifikasi (khusus shell Tauri). */
export async function openProjectDesktop(explicitPath?: string): Promise<ImportResult> {
  if (!isDesktop()) return { ok: false, message: "Mode desktop tidak aktif" };
  let target = explicitPath;
  if (!target) {
    const picked = await pickProjectFile("open");
    if (picked.status === "cancelled") {
      return { ok: false, cancelled: true, message: "Pembukaan berkas dibatalkan" };
    }
    if (picked.status !== "ok") return { ok: false, message: picked.message };
    target = picked.path;
  }
  const read = await readProjectFile(target);
  if (read.status !== "ok") return { ok: false, message: read.message, path: target };
  return importProjectText(read.content, { sourcePath: read.path, sha256: read.sha256 });
}

export function duplicateProject(id?: string): string | null {
  const s = projectStore.get();
  const src = s.projects[id ?? s.activeId ?? ""];
  if (!src) return null;
  const nidv = `P-${uid("").toUpperCase()}`;
  const idMap = new Map<string, string>();
  const items = src.items.map((it) => {
    const n = `${nidv}-${it.id}`;
    idMap.set(it.id, n);
    const copy: WorkItem = { ...it, id: n, ...(it.vol ? { vol: it.vol.map((v) => ({ ...v, id: `${n}-${v.id.slice(-2)}` })) } : {}) };
    return copy;
  });
  const remapIds = (m: Record<string, unknown>) => {
    const out: Record<string, never> = {};
    Object.entries(m).forEach(([k, val]) => (out as Record<string, unknown>)[idMap.get(k) ?? k] = val as never);
    return out as unknown as Project["sched"] & Project["notes"];
  };
  const rid=(x:string)=>idMap.get(x)??x;
  const np: Project = { ...src, id: nidv, info: { ...src.info, name: `${src.info.name} (salinan)` }, items, notes: remapIds(src.notes ?? {}) as unknown as Record<string, string>, sched: remapIds(src.sched ?? {}), prog: remapIds(src.prog ?? {}) as unknown as Record<string, number>, act: remapIds(src.act ?? {}) as unknown as Record<string, number>, sample: false,
    bbs:src.bbs?.map(x=>({...x,id:`${nidv}-${x.id}`,itemId:rid(x.itemId)})),
    schedule:src.schedule?{...src.schedule,crew:remapIds(src.schedule.crew??{}) as unknown as Record<string,number>,dependencies:src.schedule.dependencies?.map(d=>({...d,from:rid(d.from),to:rid(d.to)})),baseline:src.schedule.baseline?{...src.schedule.baseline,sched:remapIds(src.schedule.baseline.sched),prog:remapIds(src.schedule.baseline.prog) as unknown as Record<string,number>}:undefined}:undefined,
    commercial:src.commercial?{...src.commercial,actualEntries:src.commercial.actualEntries?.map(x=>({...x,activityId:rid(x.activityId)})),opname:src.commercial.opname?.map(x=>({...x,activityId:rid(x.activityId)}))}:undefined };
  projectStore.set({ projects: { ...s.projects, [nidv]: np }, order: [nidv, ...s.order], activeId: nidv, undo: [], redo: [], savedAt: { ...s.savedAt, [nidv]: Date.now() } });
  return nidv;
}

/** Memindahkan sekumpulan baris (beserta isi kelompok) ke dalam kelompok tujuan. Satu transaksi. */
export function moveToGroup(ids: string[], groupId: string): boolean {
  const p = getProject();
  if (!p || !ids.length) return false;
  const set = new Set(ids);
  const tid = p.items.findIndex((i) => i.id === groupId);
  if (tid < 0 || p.items[tid].type !== "group") return false;
  const target = p.items[tid];
  // kumpulkan blok baris yang dipindah (urut sesuai asli)
  const moving: { start: number; end: number }[] = [];
  let i = 0;
  while (i < p.items.length) {
    const it = p.items[i];
    if (set.has(it.id)) {
      const end = it.type === "group" ? blockEnd(p.items, i) : i + 1;
      // lewati bila induknya juga ikut pindah (blok bersarang)
      const insideMoved = it.level > 0 && moving.some((m) => m.start <= i && i < m.end);
      if (!insideMoved) moving.push({ start: i, end });
      i = end;
    } else i++;
  }
  if (!moving.length) return false;
  const delta = target.level + 1 - p.items[moving[0].start].level;
  const movedItems: WorkItem[] = [];
  moving.forEach(({ start, end }) => {
    for (let k = start; k < end; k++) {
      if (p.items[k].level + delta < 0) continue;
      movedItems.push({ ...p.items[k], level: p.items[k].level + delta });
    }
  });
  // hapus blok, lalu sisipkan di akhir kelompok tujuan (setelah penghapusan)
  let items = p.items.filter((_, k) => !moving.some((m) => m.start <= k && k < m.end));
  const gEnd = blockEnd(items, items.findIndex((i2) => i2.id === groupId));
  items = [...items.slice(0, gEnd), ...movedItems, ...items.slice(gEnd)];
  mutate(`Pindahkan ${movedItems.length} baris ke "${target.name}"`, (pp) => ({ ...pp, items }));
  return true;
}

/** Menduplikasi baris yang dipilih (kelompok beserta anaknya) dengan ID baru. */
export function duplicateRows(ids: string[]): string[] {
  const p = getProject();
  if (!p || !ids.length) return [];
  const set = new Set(ids);
  const blocks: WorkItem[][] = [];
  const newIds: string[] = [];
  let i = 0;
  while (i < p.items.length) {
    const it = p.items[i];
    if (set.has(it.id)) {
      const end = it.type === "group" ? blockEnd(p.items, i) : i + 1;
      const insideMoved = it.level > 0 && blocks.some((b) => b[0].id === it.id);
      if (!insideMoved || it.level === 0) {
        const block = p.items.slice(i, end).map((x) => ({ ...x, id: newItemId() }));
        blocks.push(block);
        newIds.push(block[0].id);
      }
      i = end;
    } else i++;
  }
  if (!blocks.length) return [];
  const last = Math.max(...ids.map((id) => p.items.findIndex((x) => x.id === id)));
  const end = p.items[last].type === "group" ? blockEnd(p.items, last) : last + 1;
  const items = [...p.items.slice(0, end), ...blocks.flat(), ...p.items.slice(end)];
  mutate(`Duplikasi ${newIds.length} baris / kelompok`, (pp) => ({ ...pp, items }));
  return newIds;
}
export function linkSampleModel() {
  mutate("Tautkan model contoh (simulasi)", (p) => ({ ...p, hasModel: true }));
}

export function createProject(name: string, lokasi: string, template: boolean): string {
  const s = projectStore.get();
  const id = `P-${uid("").toUpperCase()}`;
  const p = emptyProject(id, name.trim() || "Proyek Tanpa Judul", lokasi, template);
  projectStore.set({ projects: { ...s.projects, [id]: p }, order: [id, ...s.order], activeId: id, undo: [], redo: [], savedAt: { ...s.savedAt, [id]: Date.now() } });
  return id;
}
export function openProject(id: string) {
  if (projectStore.get().projects[id]) projectStore.set({ activeId: id, undo: [], redo: [] });
}
export function closeProject() {
  projectStore.set({ activeId: null, undo: [], redo: [] });
}
/** Menandai tersimpan HANYA lewat jalur terverifikasi saveProjectNow (tidak lagi memasang penanda sebelum terbukti tertulis). */
export function saveProject() {
  saveProjectNow();
}
export function deleteProject(id: string) {
  const s = projectStore.get();
  if (id === SAMPLE_ID) return;
  const projects = { ...s.projects };
  delete projects[id];
  const filePaths = s.filePaths ? { ...s.filePaths } : undefined;
  if (filePaths) delete filePaths[id];
  projectStore.set({ projects, order: s.order.filter((x) => x !== id), activeId: s.activeId === id ? null : s.activeId, filePaths });
}
