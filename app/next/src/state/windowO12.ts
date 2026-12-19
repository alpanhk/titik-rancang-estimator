"use client";
// Integrasi O12: sesi jendela OS O15 di atas docking O3, store layout & store proyek.
//
// Perintah nyata (detach/reattach/pindah monitor/tutup dua fase) dijalankan di sini;
// logika murni ada di adapters/windowO12.ts. Modul ini TIDAK menulis penyimpanan
// proyek sendiri: semua simpan/tutup memakai jalur O11 (saveProjectNow /
// saveProjectDesktop) yang disuntikkan lewat port.
//
// Batas: uji GUI Windows nyata (dua jendela native, monitor fisik) tetap fase desktop;
// bukti di sini adalah uji integrasi lokal dengan jembatan palsu.

import { createStore } from "@/core/store";
import type { Project } from "@/domain/types";
import { listSheets, switchSheet } from "@/domain/multiO";
import type { Area } from "@/docking/api";
import type { Layout } from "@/docking/model";
import { isDesktop } from "@/adapters/desktop";
import { windowO15, type WindowO15Bridge, type WindowO15Closed, type WindowO15Monitor, type WindowO15Ticket } from "@/adapters/windowO15";
import { apply, layoutStore, openPanel } from "@/state/layout";
import { getProject, mutateMulti, openProject, projectStore, saveProjectDesktop, saveProjectNowLocked } from "@/state/project";
import { toast } from "@/state/app";
import { PANELS } from "@/registry/meta";
import {
  bootstrapO12, detachPanelO12, pickMonitorO12, reattachPanelO12,
  reconcileMonitorsO12, stepCloseO12,
} from "@/adapters/windowO12";

export type { Area };

// ---------- store transien (tidak dipersist) ----------

export interface WindowO12Record {
  label: string;
  projectId: string;
  kind: "sheet" | "panel";
  targetId: string;
  monitorId: string | null;
  phase: "open" | "close-requested";
  token: number | null;
  reason: "close" | "return" | null;
}

export interface WindowO12Snapshot {
  projectId: string | null;
  monitors: WindowO15Monitor[];
  primary: string | null;
  records: WindowO12Record[];
  lastMessage: string | null;
  lastError: string | null;
}

export const windowO12Store = createStore<{ byProject: Record<string, WindowO12Snapshot> }>({ byProject: {} });
const publishToStore = (snap: WindowO12Snapshot): void => {
  if (!snap.projectId) return;
  const cur = windowO12Store.get().byProject;
  windowO12Store.set({ byProject: { ...cur, [snap.projectId]: snap } });
};

// ---------- hasil aksi ----------

export type O12ActionResult =
  | { ok: true; message: string; label?: string; monitorId?: string | null; fallbackMonitor?: boolean }
  | { ok: false; message: string; fallback?: "compare" | "float" | "none" };

const gagal = (message: string, fallback?: "compare" | "float" | "none"): O12ActionResult => ({ ok: false, message, ...(fallback ? { fallback } : {}) });

// ---------- port ----------

export interface WindowO12Ports {
  bridge: WindowO15Bridge;
  getLayout(): Layout;
  setLayout(next: Layout, opts?: { history?: boolean }): void;
  lookupProject(id: string): Project | null;
  getProject(): Project | null;
  /** Label jendela ini sendiri (untuk handshake tutup dari jendela anak). */
  selfLabel?: string;
  openProject?(id: string): void;
  switchSheet?(p: Project, sheetId: string): Project;
  applyProject?(p: Project, label: string): boolean;
  openPanel?(panelId: string): void;
  panelIds(): readonly string[];
  area?(): Area;
  /** Simpan lewat jalur O11; tidak boleh menulis penyimpanan sendiri. */
  flush(): { ok: boolean; message: string } | Promise<{ ok: boolean; message: string }>;
  isDirty?(): boolean;
  notify?(kind: "info" | "error", text: string): void;
  publish?(snap: WindowO12Snapshot): void;
}

export interface WindowO12Session {
  bootstrap(search: string): Promise<ReturnType<typeof bootstrapO12> & { applied?: boolean }>;
  refreshMonitors(opts?: { rebind?: boolean }): Promise<O12ActionResult & { monitors?: WindowO15Monitor[] }>;
  openSheet(sheetId: string, opts?: { monitorId?: string }): Promise<O12ActionResult>;
  openPanel(panelId: string, opts?: { monitorId?: string }): Promise<O12ActionResult>;
  splitSheets(a: string, b: string, opts?: { monitorId?: string }): Promise<O12ActionResult>;
  moveToMonitor(label: string, monitorId: string): Promise<O12ActionResult>;
  reattach(label: string): Promise<O12ActionResult>;
  focus(label: string): Promise<O12ActionResult>;
  closeWindow(label: string): Promise<O12ActionResult>;
  closeProject(projectId?: string): Promise<O12ActionResult>;
  onClosed(closed: WindowO15Closed): void;
  onCloseRequested(ticket: WindowO15Ticket): Promise<O12ActionResult>;
  records(): WindowO12Record[];
  snapshot(): WindowO12Snapshot;
  dispose(): void;
}

// ---------- implementasi sesi ----------

export function createWindowO12(ports: WindowO12Ports): WindowO12Session {
  const records = new Map<string, WindowO12Record>();
  const preferred = new Map<string, string>();
  let monitors: WindowO15Monitor[] = [];
  let primary: string | null = null;
  let lastMessage: string | null = null;
  let lastError: string | null = null;
  let disposed = false;

  const area = (): Area | undefined => (ports.area ? ports.area() : undefined);
  const targetKey = (kind: string, id: string) => `${kind}:${id}`;

  function notify(kind: "info" | "error", text: string): void {
    if (kind === "error") lastError = text;
    else lastMessage = text;
    ports.notify?.(kind, text);
  }

  function snapshot(): WindowO12Snapshot {
    return {
      projectId: ports.getProject()?.id ?? null,
      monitors: monitors.map((m) => ({ ...m })),
      primary,
      records: [...records.values()].map((r) => ({ ...r })),
      lastMessage,
      lastError,
    };
  }

  function publish(): void {
    ports.publish?.(snapshot());
  }

  async function refreshMonitors(opts?: { rebind?: boolean }): Promise<O12ActionResult & { monitors?: WindowO15Monitor[] }> {
    const out = await ports.bridge.monitors();
    if (out.status !== "ok") {
      return { ...gagal(out.message, "none"), monitors: monitors.map((m) => ({ ...m })) };
    }
    monitors = out.value.monitors.map((m) => ({ ...m }));
    primary = out.value.primary;
    const screens = monitors.map((m) => m.id);
    const rec = reconcileMonitorsO12(ports.getLayout(), area(), screens, typeof window !== "undefined" ? window.devicePixelRatio : undefined);
    if (rec.changed) ports.setLayout(rec.layout, { history: false });
    // Monitor yang dilepas: jendela dipindah ke fallback (bukan dibiarkan di luar layar).
    let dipindah = 0;
    if (opts?.rebind !== false) {
      for (const r of records.values()) {
        if (r.monitorId && screens.includes(r.monitorId)) continue;
        const pick = pickMonitorO12(monitors, r.monitorId);
        if (!pick.id) continue;
        const moved = await ports.bridge.detach(r.projectId, r.label, pick.id);
        if (moved.status === "ok") {
          r.monitorId = moved.value.monitorId ?? pick.id;
          dipindah++;
        } else {
          notify("error", `Gagal memindahkan jendela '${r.label}': ${moved.message}`);
        }
      }
    }
    publish();
    return {
      ok: true,
      message: dipindah
        ? `${screens.length} monitor terbaca; ${dipindah} jendela dipindah ke monitor yang tersedia.`
        : `${screens.length} monitor terbaca; tidak ada jendela yang perlu dipindah.`,
      monitors: monitors.map((m) => ({ ...m })),
    };
  }

  async function ensureMonitors(): Promise<boolean> {
    if (monitors.length) return true;
    const r = await refreshMonitors({ rebind: false });
    return r.ok;
  }

  async function openNative(kind: "sheet" | "panel", targetId: string, opts?: { monitorId?: string }): Promise<O12ActionResult> {
    const p = ports.getProject();
    if (!p) return gagal("Tidak ada proyek terbuka");
    if (disposed) return gagal("Sesi jendela sudah ditutup");
    if (!ports.bridge.available()) return gagal("Jendela OS independen hanya tersedia pada aplikasi desktop", "none");
    await ensureMonitors();
    if (!monitors.length) return gagal("Tidak ada monitor yang terbaca — jendela tidak dapat ditempatkan", "none");
    const wanted = opts?.monitorId ?? preferred.get(targetKey(kind, targetId)) ?? null;
    const pick = pickMonitorO12(monitors, wanted);
    if (!pick.id) return gagal("Tidak ada monitor yang terbaca", "none");
    const title = kind === "sheet" ? listSheets(p).find((s) => s.node.id === targetId)?.node.name : undefined;
    const out = await ports.bridge.open({ projectId: p.id, kind, targetId, title, monitorId: pick.id });
    if (out.status !== "ok") return gagal(out.message, "none");
    const rec: WindowO12Record = {
      label: out.value.label,
      projectId: p.id,
      kind,
      targetId,
      monitorId: out.value.monitorId ?? pick.id,
      phase: "open",
      token: null,
      reason: null,
    };
    records.set(rec.label, rec);
    if (pick.id) preferred.set(targetKey(kind, targetId), pick.id);
    publish();
    return {
      ok: true,
      message: pick.fallback ? `Jendela '${targetId}' dibuka (${pick.reason}).` : `Jendela '${targetId}' dibuka di monitor '${pick.id}'.`,
      label: rec.label,
      monitorId: rec.monitorId,
      fallbackMonitor: pick.fallback,
    };
  }

  function handleClosed(closed: WindowO15Closed): void {
    const rec = records.get(closed.label);
    if (!rec) return; // event jendela lain / sudah dibersihkan
    records.delete(closed.label);
    const kembali = closed.reason === "return" || closed.reason === "project-teardown" || closed.reason === "forced" || closed.reason === "destroyed";
    if (kembali && rec.kind === "panel") {
      const r = reattachPanelO12(ports.getLayout(), rec.targetId, area());
      if (r.changed) ports.setLayout(r.layout, { history: false });
      notify("info", `Panel '${rec.targetId}' dikembalikan ke jendela utama.`);
    } else if (kembali && rec.kind === "sheet") {
      const p = ports.getProject();
      const aktif = p ? (p.multiRab?.activeId ?? p.id) : null;
      if (p && aktif !== rec.targetId && ports.switchSheet && ports.applyProject) {
        const next = ports.switchSheet(p, rec.targetId);
        if (next) ports.applyProject(next, "Kembalikan sheet dari jendela");
      }
      notify("info", `Sheet '${rec.targetId}' dikembalikan.`);
    } else {
      notify("info", `Jendela '${closed.label}' ditutup.`);
    }
    publish();
  }

  return {
    async bootstrap(search) {
      const res = bootstrapO12(search, (id) => {
        const p = ports.lookupProject(id);
        if (!p) return null;
        return {
          multi: !!p.multiRab,
          activeSheetId: p.multiRab?.activeId ?? p.id,
          sheetIds: listSheets(p).map((s) => s.node.id),
          panelIds: ports.panelIds(),
        };
      });
      if (res.mode !== "child") return res;
      if (!ports.bridge.available()) return { ...res, applied: false };
      ports.openProject?.(res.target.projectId);
      if (res.target.kind === "sheet" && !res.isActiveSheet) {
        const p = ports.lookupProject(res.target.projectId);
        const next = p && ports.switchSheet ? ports.switchSheet(p, res.target.targetId) : null;
        if (!next || !ports.applyProject?.(next, "Navigasi jendela O15")) {
          return { mode: "invalid", message: `Sheet '${res.target.targetId}' tidak dapat diaktifkan di jendela ini.` };
        }
      }
      if (res.target.kind === "panel") ports.openPanel?.(res.target.targetId);
      return { ...res, applied: true };
    },

    refreshMonitors,

    async openSheet(sheetId, opts) {
      const p = ports.getProject();
      if (!p) return gagal("Tidak ada proyek terbuka");
      if (!listSheets(p).some((s) => s.node.id === sheetId)) return gagal(`Sheet '${sheetId}' tidak ada di proyek ini`);
      return openNative("sheet", sheetId, opts);
    },

    async openPanel(panelId, opts) {
      if (!ports.panelIds().includes(panelId)) return gagal(`Panel '${panelId}' tidak terdaftar`);
      const det = detachPanelO12(ports.getLayout(), panelId, area());
      if (!det.changed) return gagal(det.reason ?? `Panel '${panelId}' tidak dapat dilepas`);
      const res = await openNative("panel", panelId, opts);
      if (!res.ok) return res; // layout belum diubah: jendela gagal dibuka
      ports.setLayout(det.layout, { history: false });
      publish();
      return res;
    },

    async splitSheets(a, b, opts) {
      const p = ports.getProject();
      if (!p) return gagal("Tidak ada proyek terbuka");
      if (a === b) return gagal("Pilih dua sheet yang berbeda");
      const ids = listSheets(p).map((s) => s.node.id);
      if (!ids.includes(a) || !ids.includes(b)) return gagal("Sheet tidak ditemukan di proyek ini");
      if (!ports.bridge.available()) return gagal("Jendela OS independen tidak tersedia; gunakan perbandingan dua sheet di Navigator Proyek.", "compare");
      const active = p.multiRab?.activeId ?? p.id;
      if (active !== a) {
        const next = ports.switchSheet?.(p, a);
        if (!next || !ports.applyProject?.(next, "Pisah sheet: aktifkan di jendela utama")) {
          return gagal(`Sheet '${a}' tidak dapat diaktifkan di jendela utama`);
        }
      }
      const res = await openNative("sheet", b, opts);
      if (res.ok) {
        publish();
        return { ...res, message: `Split: '${a}' di jendela utama, '${b}' di jendela kedua. ${res.message}` };
      }
      return res;
    },

    async moveToMonitor(label, monitorId) {
      const rec = records.get(label);
      if (!rec) return gagal(`Jendela '${label}' tidak dikenal di sesi ini`);
      const mon = await refreshMonitors({ rebind: false });
      if (!mon.ok) return mon;
      const pick = pickMonitorO12(monitors, monitorId);
      if (!pick.id) return gagal("Tidak ada monitor yang terbaca");
      const out = await ports.bridge.detach(rec.projectId, label, pick.id);
      if (out.status !== "ok") return gagal(out.message);
      rec.monitorId = out.value.monitorId ?? pick.id;
      preferred.set(targetKey(rec.kind, rec.targetId), pick.id);
      publish();
      return {
        ok: true,
        message: pick.fallback ? `${pick.reason}; jendela dipindah ke '${pick.id}'.` : `Jendela dipindah ke monitor '${pick.id}'.`,
        label,
        monitorId: rec.monitorId,
        fallbackMonitor: pick.fallback,
      };
    },

    async reattach(label) {
      const rec = records.get(label);
      if (!rec) return gagal(`Jendela '${label}' tidak dikenal di sesi ini`);
      const out = await ports.bridge.requestClose(rec.projectId, label, "return");
      if (out.status !== "ok") return gagal(out.message);
      rec.phase = "close-requested";
      rec.token = out.value.token;
      rec.reason = "return";
      publish();
      return { ok: true, message: `Permintaan kembali dikirim untuk '${label}'; panel dikembalikan setelah jendela ditutup.`, label };
    },

    async focus(label) {
      const rec = records.get(label);
      if (!rec) return gagal(`Jendela '${label}' tidak dikenal di sesi ini`);
      const out = await ports.bridge.focus(rec.projectId, label);
      return out.status === "ok" ? { ok: true, message: `Jendela '${label}' difokuskan.`, label } : gagal(out.message);
    },

    async closeWindow(label) {
      const rec = records.get(label);
      if (!rec) return gagal(`Jendela '${label}' tidak dikenal di sesi ini`);
      const out = await ports.bridge.requestClose(rec.projectId, label, "close");
      if (out.status !== "ok") return gagal(out.message);
      rec.phase = "close-requested";
      rec.token = out.value.token;
      rec.reason = "close";
      publish();
      return { ok: true, message: `Permintaan tutup dikirim untuk '${label}'.`, label };
    },

    async closeProject(projectId) {
      const pid = projectId ?? ports.getProject()?.id;
      if (!pid) return gagal("Tidak ada proyek untuk ditutup");
      const out = await ports.bridge.closeProject(pid);
      if (out.status !== "ok") return gagal(out.message);
      for (const [label, rec] of [...records]) if (rec.projectId === pid) records.delete(label);
      publish();
      return { ok: true, message: `${out.value.closed} jendela proyek ditutup.` };
    },

    onClosed: handleClosed,

    async onCloseRequested(ticket) {
      const rec = records.get(ticket.label);
      // Jendela anak menangani tiket untuk dirinya sendiri (tidak punya record pembuka).
      const projectId = rec?.projectId ?? (ports.selfLabel === ticket.label ? ports.getProject()?.id ?? null : null);
      if (!projectId) return gagal(`Tiket tutup untuk jendela asing '${ticket.label}' diabaikan`);
      if (rec && rec.token !== null && rec.token !== ticket.token) {
        const c = await ports.bridge.cancelClose(projectId, ticket.label, ticket.token);
        const why = "Token tutup tidak cocok dengan permintaan terakhir";
        notify("error", `${why}${c.status !== "ok" ? ` (${c.message})` : ""}`);
        return gagal(why);
      }
      const perluSimpan = !ports.isDirty || ports.isDirty();
      const step = await stepCloseO12(ticket, {
        flush: () => (perluSimpan ? ports.flush() : { ok: true, message: "Tidak ada perubahan" }),
        confirm: () => undefined,
        cancel: async (reason) => {
          await ports.bridge.cancelClose(projectId, ticket.label, ticket.token);
          notify("error", `Tutup jendela dibatalkan. ${reason}`);
        },
      });
      if (step.kind === "cancel") return gagal(step.reason);
      const out = await ports.bridge.confirmClose(projectId, ticket.label, ticket.token);
      if (out.status !== "ok") {
        notify("error", `Konfirmasi tutup gagal: ${out.message}`);
        return gagal(out.message);
      }
      handleClosed(out.value);
      return { ok: true, message: `Jendela '${ticket.label}' ditutup dengan aman.`, label: ticket.label };
    },

    records: () => [...records.values()].map((r) => ({ ...r })),
    snapshot,
    dispose() {
      disposed = true;
      records.clear();
      preferred.clear();
    },
  };
}

// ---------- sesi produksi (lazy) ----------

let singleton: WindowO12Session | null = null;

function areaDariDokumen(): Area {
  const el = typeof document !== "undefined" ? document.getElementById("dock-area") : null;
  return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 1200, h: 600 };
}

/**
 * Port produksi nyata: layout store, project store, dan jalur simpan O11.
 * Modul ini tidak menulis penyimpanan proyek sendiri; flush hanya memanggil
 * saveProjectDesktop / saveProjectNow milik O11.
 */
function produksiPorts(): WindowO12Ports {
  return {
    bridge: windowO15,
    getLayout: () => {
      const s = layoutStore.get();
      return s.live[s.ws];
    },
    setLayout: (next, opts) => apply(() => next, opts?.history ?? false),
    lookupProject: (id) => projectStore.get().projects[id] ?? null,
    getProject,
    selfLabel: labelJendelaSendiri(),
    openProject,
    switchSheet,
    applyProject: (p, label) => mutateMulti(label, () => p),
    openPanel,
    panelIds: () => PANELS.map((p) => p.id),
    area: areaDariDokumen,
    flush: async () => {
      if (!getProject()) return { ok: true, message: "Tidak ada proyek" };
      if (isDesktop()) {
        const r = await saveProjectDesktop();
        return { ok: r.status === "ok", message: r.message };
      }
      return saveProjectNowLocked();
    },
    isDirty: () => {
      const s = projectStore.get();
      return s.activeId ? (s.dirty[s.activeId] ?? 0) > 0 : false;
    },
    notify: (_kind, text) => toast(text),
    publish: publishToStore,
  };
}

/** Label jendela WebView2 saat ini bila runtime menyediakannya (desktop). */
export function labelJendelaSendiri(): string | undefined {
  try {
    const t = (window as unknown as { __TAURI__?: { window?: { getCurrentWindow?: () => { label?: string } } } }).__TAURI__;
    return t?.window?.getCurrentWindow?.()?.label;
  } catch {
    return undefined;
  }
}

export function getWindowO12(): WindowO12Session {
  if (singleton) return singleton;
  singleton = createWindowO12(produksiPorts());
  return singleton;
}

