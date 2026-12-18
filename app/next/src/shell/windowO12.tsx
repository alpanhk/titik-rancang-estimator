"use client";
// Integrasi shell O12: bootstrap jendela anak O15, event tutup/kembali dua fase,
// pemantauan monitor, dan entri menu docking untuk melepas/mengembalikan panel.
//
// Hanya aktif pada desktop Tauri (windowO15.available()); di browser semua entri
// menu disembunyikan dan hook tidak mendaftarkan apa pun. Tidak menulis data sendiri.

import { useEffect } from "react";
import { Dock, ExternalLink, Locate, Monitor, X } from "lucide-react";
import { listenWindowO15, windowO15, type WindowO15Listener } from "@/adapters/windowO15";
import { getWindowO12, labelJendelaSendiri } from "@/state/windowO12";
import { openDialog, toast, type MenuItem } from "@/state/app";
import { projectStore } from "@/state/project";

/**
 * Dipasang sekali di AppShell. Pada desktop:
 * - jendela anak membaca query O15 dan hanya mengaktifkan proyek/target miliknya,
 * - permintaan tutup disimpan dulu lalu dikonfirmasi/dibatalkan,
 * - jendela proyek lama ditutup sebelum pengguna pindah proyek,
 * - daftar monitor disegarkan saat fokus/resize (fallback bila monitor dilepas).
 */
export function useWindow12Shell(): void {
  useEffect(() => {
    if (!windowO15.available()) return; // browser: tidak ada jendela OS
    const session = getWindowO12();
    let alive = true;
    let listener: WindowO15Listener | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    let lastProject = projectStore.get().activeId;
    const unsubProject = projectStore.subscribe(() => {
      const cur = projectStore.get().activeId;
      if (cur === lastProject) return;
      const prev = lastProject;
      lastProject = cur;
      // Hanya jendela yang MEMANG membuka jendela proyek lama yang menutupnya;
      // jendela anak yang baru pindah proyek tidak boleh menutup jendela proyek lain.
      if (prev && session.records().some((r) => r.projectId === prev)) void session.closeProject(prev);
    });

    void (async () => {
      const boot = await session.bootstrap(window.location.search);
      if (!alive) return;
      if (boot.mode === "invalid") {
        toast(boot.message);
        return;
      }
      listener = await listenWindowO15(
        {
          closeRequested: (ticket) => void session.onCloseRequested(ticket),
          windowClosed: (closed) => session.onClosed(closed),
        },
        { windowLabel: labelJendelaSendiri() },
      );
      if (!alive) {
        listener.unsubscribe();
        return;
      }
      if (listener.errors.length) toast(`Sebagian event jendela tidak tersedia: ${listener.errors.join("; ")}`);
      await session.refreshMonitors();
    })();

    const onArea = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void session.refreshMonitors();
      }, 250);
    };
    window.addEventListener("resize", onArea);
    window.addEventListener("focus", onArea);
    return () => {
      alive = false;
      unsubProject();
      listener?.unsubscribe();
      if (timer) clearTimeout(timer);
      window.removeEventListener("resize", onArea);
      window.removeEventListener("focus", onArea);
    };
  }, []);
}

/** Entri menu panel (dockHooks.extraMenu) untuk jendela OS. Kosong di browser. */
export function windowO12MenuItems(panelId: string): MenuItem[] {
  if (!windowO15.available()) return [];
  const session = getWindowO12();
  const rec = session.records().find((r) => r.kind === "panel" && r.targetId === panelId);
  const run = (label: string, fn: () => Promise<{ message: string }>) => () => {
    void fn().then((r) => toast(`[${label}] ${r.message}`));
  };
  if (!rec) {
    return [
      { label: "Lepas ke jendela OS…", icon: ExternalLink, run: run("jendela", () => session.openPanel(panelId)) },
    ];
  }
  return [
    { label: "Fokuskan jendela OS", icon: Locate, run: run("fokus", () => session.focus(rec.label)) },
    { label: "Pindahkan jendela ke monitor…", icon: Monitor, run: () => pilihMonitor(rec.label) },
    { label: "Kembalikan ke jendela utama", icon: Dock, run: run("kembali", () => session.reattach(rec.label)) },
    { label: "Tutup jendela OS", icon: X, run: run("tutup", () => session.closeWindow(rec.label)) },
  ];
}

function pilihMonitor(label: string): void {
  const mons = getWindowO12().snapshot().monitors;
  if (!mons.length) {
    toast("Tidak ada monitor yang terbaca");
    return;
  }
  openDialog({
    title: "Pindahkan Jendela ke Monitor",
    message: "Bila monitor pilihan sudah dilepas, jendela dipindah ke monitor utama dan alasannya dilaporkan.",
    fields: [{
      key: "mon",
      label: "Monitor",
      value: mons[0].id,
      options: mons.map((m) => [m.id, `${m.id}${m.primary ? " (utama)" : ""} · ${m.width}×${m.height} @ ${m.scaleFactor}×`]),
    }],
    okLabel: "Pindahkan",
    onOk: (v) => {
      void getWindowO12().moveToMonitor(label, v.mon).then((r) => toast(r.message));
    },
  });
}
