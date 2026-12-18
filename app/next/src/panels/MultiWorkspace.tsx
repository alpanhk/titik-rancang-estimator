"use client";
// Multi RAB (A2) — pengikat modul nyata. Seluruh perilaku UI ada di
// multiO2host.tsx / multiO2nav.tsx / multiO2sheet.tsx (dapat diuji dengan
// fixture); komponen kontrak A3–A7 dipasang hanya saat dibuka pengguna.
import type { Project } from "@/domain/types";
import {
  areaOf, enableMulti, listSheets, lockedO, moveNode, removeNode, switchSheet, updateNode, validateMulti,
} from "@/domain/multiO";
import { multiBlockStore, mutateMulti } from "@/state/project";
import { addNodeDenganHsd } from "./multiO12integrasi";
import { MultiHarga } from "./MultiHarga";
import { MultiRekap } from "./MultiRekap";
import { MultiSalin } from "./MultiSalin";
import { MultiEkspor } from "./MultiEkspor";
import { MultiKendali } from "./MultiKendali";
import { MultiWorkspaceHost, type MultiApi, type MultiSlots } from "./multiO2host";
import { MultiNavigatorHost } from "./multiO2nav";
import { MultiSheetBarHost } from "./multiO2sheet";

/** Kontrak O1 → API UI. Satu fungsi per kebutuhan; tidak ada logika domain di sini. */
const api: MultiApi = {
  enableMulti,
  listSheets,
  switchSheet,
  addNode: addNodeDenganHsd,
  updateNode,
  moveNode,
  removeNode,
  validateMulti,
  areaOf,
  lockedO,
  tx: mutateMulti,
  lastBlockReason: () => multiBlockStore.get().reason,
};

/** Komponen kontrak dipanggil dengan satu props {p} dan mengurus state-nya sendiri. */
const slots: MultiSlots = {
  harga: MultiHarga,
  rekap: MultiRekap,
  salin: MultiSalin,
  ekspor: MultiEkspor,
  kendali: MultiKendali,
};

/** Panel kerja: alat, pencarian lintas RAB, perbandingan dua sheet. */
export function MultiWorkspace({ p, onClose, onOpenNavigator }: { p: Project; onClose?: () => void; onOpenNavigator?: () => void }) {
  return <MultiWorkspaceHost p={p} api={api} slots={slots} onClose={onClose} onOpenNavigator={onOpenNavigator} />;
}

/** Navigator Proyek: pohon Multi RAB bertab Proyek/Pekerjaan/Parameter (dapat berdiri sendiri). */
export function MultiNavigator({ p, onClose, standalone }: { p: Project; onClose?: () => void; standalone?: boolean }) {
  return <MultiNavigatorHost p={p} api={api} onClose={onClose} standalone={standalone} />;
}

/** Strip tab sheet ringkas yang tinggal di area grid. */
export function MultiSheetBar({ p, navOpen, onNavigator, toolsOpen, onTools, onClose }: {
  p: Project;
  navOpen?: boolean;
  onNavigator?: () => void;
  toolsOpen?: boolean;
  onTools?: () => void;
  onClose?: () => void;
}) {
  return <MultiSheetBarHost p={p} api={api} navOpen={navOpen} onNavigator={onNavigator} toolsOpen={toolsOpen} onTools={onTools} onClose={onClose} />;
}

// ---------- API integrasi untuk A12 (satu titik impor) ----------
export {
  MULTI_NAV_PANEL_ID, MULTI_NAV_PANEL_META, createMultiNavDockApi, multiNavDock, MultiNavigatorHost,
} from "./multiO2nav";
export type { MultiNavDockApi, NavTab } from "./multiO2nav";
