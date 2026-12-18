"use client";
// Strip tab sheet ringkas Multi RAB (A2/O14) yang tetap tinggal di area grid.
// Pohon dan perintah node pindah ke Navigator Proyek; di sini hanya tab sheet
// independen: pilih, tutup, tab berikutnya, plus pintu ke Navigator dan alat.
import { useCallback, useMemo } from "react";
import { FolderTree, Wrench, X } from "lucide-react";
import { cls } from "@/core/cls";
import type { Project } from "@/domain/types";
import { toast } from "@/state/app";
import { usePUi } from "@/state/ui";
import { buildTreeRows, nextTabId, rabNodesInOrder, tabsModel } from "./multiO2model";
import { MultiTabs, type TabView } from "./multiO2views";
import { multiOf, type MultiApi } from "./multiO2host";

export interface MultiSheetBarProps {
  p: Project;
  api: MultiApi;
  /** Navigator sedang terbuka di dokumen. */
  navOpen?: boolean;
  onNavigator?: () => void;
  /** Panel alat Multi RAB sedang terbuka. */
  toolsOpen?: boolean;
  onTools?: () => void;
  onClose?: () => void;
}

export function MultiSheetBarHost({ p, api, navOpen, onNavigator, toolsOpen, onTools, onClose }: MultiSheetBarProps) {
  const mr = multiOf(p);
  const [openTabs, setOpenTabs] = usePUi<Record<string, true>>("multi.tabs", {});
  const sheets = useMemo(() => (mr ? api.listSheets(p) : []), [p, api, mr]);
  const rows = useMemo(() => buildTreeRows(mr?.nodes ?? []), [mr?.nodes]);
  const allSheetIds = useMemo(() => rabNodesInOrder(rows).map((r) => r.node.id), [rows]);
  const activeId = mr?.activeId ?? "";
  const tabs = useMemo(() => tabsModel(allSheetIds, openTabs, activeId), [allSheetIds, openTabs, activeId]);

  const tabViews: TabView[] = tabs.order.map((id) => {
    const row = rows.find((r) => r.node.id === id);
    const s = sheets.find((x) => x.node.id === id);
    return { id, name: row?.node.name ?? s?.node.name ?? id, kind: row?.node.kind ?? "rab", locked: !!row?.lockedBy, active: id === activeId };
  });

  const switchTo = useCallback(
    (id: string) => {
      if (!mr || id === activeId) return;
      const ok = api.tx("Pindah RAB", (pp) => api.switchSheet(pp, id));
      if (!ok) {
        toast(api.lastBlockReason() ? `Pindah RAB ditolak: ${api.lastBlockReason()}` : "Pindah RAB ditolak");
        return;
      }
      setOpenTabs({ ...openTabs, [id]: true });
    },
    [mr, activeId, api, openTabs, setOpenTabs],
  );

  const closeOne = useCallback(
    (id: string) => {
      const next = { ...openTabs };
      delete next[id];
      if (id === activeId) {
        const i = tabs.order.indexOf(id);
        const cand = tabs.order[i + 1] ?? tabs.order[i - 1];
        if (cand) switchTo(cand);
      }
      setOpenTabs(next);
    },
    [openTabs, activeId, tabs.order, switchTo, setOpenTabs],
  );

  const onNext = useCallback(
    (dir: 1 | -1) => {
      const id = nextTabId(tabs.order, activeId, dir);
      if (id) switchTo(id);
    },
    [tabs.order, activeId, switchTo],
  );

  if (!mr) return null;

  return (
    <div className="multi-sheetbar" data-testid="multi-sheetbar" aria-label="Tab sheet Multi RAB">
      <button
        type="button"
        className={cls("multi-btn", navOpen && "on")}
        data-testid="multi-sheetbar-nav"
        aria-pressed={!!navOpen}
        title="Buka/lipat Navigator Proyek (pohon, pekerjaan, parameter)"
        onClick={onNavigator}
      >
        <FolderTree />
        <span className="lbl">Navigator</span>
      </button>
      <MultiTabs tabs={tabViews} onPick={switchTo} onClose={closeOne} onNext={onNext} />
      <button
        type="button"
        className={cls("multi-btn", toolsOpen && "on")}
        data-testid="multi-sheetbar-tools"
        aria-pressed={!!toolsOpen}
        title="Panel alat Multi RAB: harga bersama, rekap, salin, ekspor, kendali, pencarian, bandingkan"
        onClick={onTools}
      >
        <Wrench />
        <span className="lbl">Alat</span>
      </button>
      {onClose && (
        <button type="button" className="multi-icon" data-testid="multi-sheetbar-close" aria-label="Tutup tab sheet Multi RAB" title="Tutup" onClick={onClose}>
          <X />
        </button>
      )}
    </div>
  );
}
