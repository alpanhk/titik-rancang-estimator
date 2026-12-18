"use client";
// Navigator Proyek Multi RAB (A2/O13–O14) — pohon lokasi/gedung/RAB dipisahkan
// dari area grid menjadi panel mandiri bertab Proyek / Pekerjaan / Parameter.
// Komponen ini tidak bergantung pada RabDocument: dapat dipasang sebagai panel
// dock sendiri (lihat multiNavDock) atau tertanam, dan dapat terlipat.
import { useCallback, useDeferredValue, useMemo, useState, type MouseEvent as RMouseEvent, type ReactNode } from "react";
import {
  Building2, ChevronDown, ChevronUp, ExternalLink, FileSpreadsheet, FolderTree, ListTree, MapPin, Pin, Search,
  SlidersHorizontal, TriangleAlert, X,
} from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp } from "@/core/format";
import { compute } from "@/domain/compute";
import type { Project } from "@/domain/types";
import * as M from "@/docking/model";
import type { Rect, Side } from "@/docking/model";
import { PANEL_MAP, type PanelMeta } from "@/registry/meta";
import { openDialog, openMenu, toast, type MenuItem } from "@/state/app";
import {
  autoHide as autoHidePanels, closePanel, dockPanels, floatPanel, getLayout, openPanel,
} from "@/state/layout";
import { selectItem, usePUi } from "@/state/ui";
import {
  buildTreeRows, compareSheets, deleteImpact, dropPlan, pathOf, rabNodesInOrder, searchSheets,
  tabsModel, treeKeyAction, validateNodeDraft, visibleTreeRows, KIND_LABEL,
  type CompareInput, type CompareResult, type MultiNodeLike, type NodeKind, type SearchResult, type SheetLike, type TreeRow,
} from "./multiO2model";
import {
  MultiCompare, MultiIssues, MultiKeyHint, MultiLockButton, MultiSearch, MultiSheetChip, MultiTree,
  type DropHint, type TabView,
} from "./multiO2views";
import { multiOf, type MultiApi } from "./multiO2host";
import "./MultiWorkspace.css";

// ---------- Integrasi dock (A12) ----------

/** Id panel Navigator Proyek. A12 mendaftarkan id ini di registry/meta + panels. */
export const MULTI_NAV_PANEL_ID = "tool.multinav";

/** Metadata siap pakai untuk registri panel terpusat (A12). */
export const MULTI_NAV_PANEL_META: PanelMeta = {
  id: MULTI_NAV_PANEL_ID,
  title: "Navigator Proyek",
  icon: FolderTree,
  kind: "tool",
  side: "left",
  cat: "Proyek",
  desc: "Pohon lokasi/gedung/RAB Multi RAB, pekerjaan sheet aktif dan parameter node",
};

export interface MultiNavDockApi {
  panelId: string;
  /** Panel sudah terdaftar di registry (wajib sebelum operasi dock). */
  registered(): boolean;
  open(): boolean;
  toggle(): boolean;
  close(): boolean;
  /** Lepas menjadi jendela mengambang internal dock. */
  detach(rect?: Rect): boolean;
  /** Auto-hide ke tepi seperti Database Master. */
  autoHide(side?: Side): boolean;
  /** Kembalikan ke posisi dock bawaan. */
  dock(): boolean;
  isOpen(): boolean;
}

/**
 * API dock Navigator dengan id dapat diganti (mis. untuk panel terdaftar lain).
 * Semua operasi aman: id tak terdaftar mengembalikan false tanpa mengubah layout.
 */
export function createMultiNavDockApi(panelId: string = MULTI_NAV_PANEL_ID): MultiNavDockApi {
  const registered = () => PANEL_MAP.has(panelId);
  return {
    panelId,
    registered,
    open: () => {
      if (!registered()) return false;
      openPanel(panelId);
      return true;
    },
    toggle: () => {
      if (!registered()) return false;
      if (M.isOpen(getLayout(), panelId)) closePanel(panelId);
      else openPanel(panelId);
      return true;
    },
    close: () => {
      if (!registered()) return false;
      closePanel(panelId);
      return true;
    },
    detach: (rect?: Rect) => {
      if (!registered()) return false;
      floatPanel(panelId, rect);
      return true;
    },
    autoHide: (side: Side = "left") => {
      if (!registered()) return false;
      autoHidePanels([panelId], side);
      return true;
    },
    dock: () => {
      if (!registered()) return false;
      dockPanels([panelId]);
      return true;
    },
    isOpen: () => registered() && M.isOpen(getLayout(), panelId),
  };
}

/** API bawaan untuk panel Navigator Proyek. */
export const multiNavDock: MultiNavDockApi = createMultiNavDockApi();

/** Tipe API A1 yang dipakai Navigator/panel kerja, diekspor untuk pemasangan A12. */
export type { MultiApi } from "./multiO2host";

// ---------- Model tab ----------

export type NavTab = "proyek" | "pekerjaan" | "parameter";

export const NAV_TABS: { id: NavTab; label: string; icon: ReactNode }[] = [
  { id: "proyek", label: "Proyek", icon: <FolderTree /> },
  { id: "pekerjaan", label: "Pekerjaan", icon: <ListTree /> },
  { id: "parameter", label: "Parameter", icon: <SlidersHorizontal /> },
];

export interface MultiNavigatorProps {
  p: Project;
  api: MultiApi;
  onClose?: () => void;
  /** Panel dock mandiri (default) atau tertanam di dokumen. */
  standalone?: boolean;
}

const newNodeId = () => `MN-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();
const EMPTY_NODES: MultiNodeLike[] = [];

function compareInputOf(s: SheetLike): CompareInput {
  const c = compute(s.project as Project);
  return {
    id: s.node.id,
    name: s.node.name,
    rows: c.rows.map((r) => ({ id: r.id, name: r.name, type: r.type, unit: r.unit, ahsp: r.ahsp, volume: r.volume, price: r.price, total: r.total })),
  };
}

const KindIcon = ({ kind }: { kind: NodeKind }) =>
  kind === "lokasi" ? <MapPin /> : kind === "gedung" ? <Building2 /> : <FileSpreadsheet />;

export function MultiNavigatorHost({ p, api, onClose, standalone = true }: MultiNavigatorProps) {
  const mr = multiOf(p);
  const [tab, setTab] = usePUi<NavTab>("multi.navtab", "proyek");
  const [navCollapsed, setNavCollapsed] = usePUi<boolean>("multi.navCollapsed", false);
  const [collapsed, setCollapsed] = usePUi<Record<string, true>>("multi.collapsed", {});
  const [selectedId, setSelectedId] = usePUi<string | null>("multi.node", null);
  const [openTabs, setOpenTabs] = usePUi<Record<string, true>>("multi.tabs", {});
  const [compareA, setCompareA] = usePUi<string>("multi.cmpA", "");
  const [compareB, setCompareB] = usePUi<string>("multi.cmpB", "");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<DropHint | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [kerjaFilter, setKerjaFilter] = useState("");
  const [issues, setIssues] = useState<string[]>([]);

  const sheets = useMemo(() => (mr ? api.listSheets(p) : []), [p, api, mr]);
  const nodes = mr?.nodes ?? EMPTY_NODES;
  const rows = useMemo(() => buildTreeRows(nodes), [nodes]);
  const visible = useMemo(() => visibleTreeRows(rows, collapsed), [rows, collapsed]);
  const activeId = mr?.activeId ?? "";
  const activeSheet = sheets.find((s) => s.node.id === activeId);
  const activeName = activeSheet?.node.name ?? "RAB aktif";
  const activePath = useMemo(() => pathOf(rows, activeId), [rows, activeId]);
  const area = mr ? api.areaOf(p, activeId) : "";
  const locked = mr ? api.lockedO(p, activeId) : false;
  const selRow = rows.find((r) => r.node.id === (selectedId ?? activeId)) ?? rows.find((r) => r.node.id === activeId);

  const computed = useMemo(() => compute(p), [p]);
  const issueCount = useMemo(() => computed.issues.filter((i) => i.sev !== "info").length, [computed]);
  const activeItems = useMemo(() => p.items ?? [], [p.items]);

  const allSheetIds = useMemo(() => rabNodesInOrder(rows).map((r) => r.node.id), [rows]);
  const tabs = useMemo(() => tabsModel(allSheetIds, openTabs, activeId), [allSheetIds, openTabs, activeId]);
  const tabViews: TabView[] = tabs.order.map((id) => {
    const row = rows.find((r) => r.node.id === id);
    const s = sheets.find((x) => x.node.id === id);
    return { id, name: row?.node.name ?? s?.node.name ?? id, kind: row?.node.kind ?? "rab", locked: !!row?.lockedBy, active: id === activeId };
  });

  const deferredQuery = useDeferredValue(query);
  const searchResult: SearchResult | null = useMemo(
    () => (searchOpen && deferredQuery.trim() ? searchSheets(sheets, deferredQuery) : null),
    [searchOpen, deferredQuery, sheets],
  );
  const compareResult: CompareResult | null = useMemo(() => {
    const a = compareA || activeId;
    if (!compareOpen || !a || !compareB || a === compareB) return null;
    const sa = sheets.find((s) => s.node.id === a);
    const sb = sheets.find((s) => s.node.id === compareB);
    if (!sa || !sb) return null;
    return compareSheets(compareInputOf(sa), compareInputOf(sb));
  }, [compareOpen, compareA, compareB, activeId, sheets]);

  const filteredItems = useMemo(() => {
    const q = kerjaFilter.trim().toLowerCase();
    if (!q) return activeItems;
    return activeItems.filter((it) => {
      const hay = `${it.name} ${it.code ?? ""} ${it.ahsp ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeItems, kerjaFilter]);

  const runTx = useCallback(
    (label: string, fn: (pp: Project) => Project): boolean => {
      const ok = api.tx(label, fn);
      if (!ok) {
        const reason = api.lastBlockReason();
        toast(reason ? `${label} ditolak: ${reason}` : `Perubahan "${label}" ditolak — tidak ada data yang diubah`);
      }
      return ok;
    },
    [api],
  );

  // Pindah wilayah sheet berharga harus dikonfirmasi eksplisit (kontrak A1 §6).
  const runAreaTx = useCallback(
    (label: string, fn: (pp: Project, opts?: { izinkanPindahWilayah?: boolean }) => Project): boolean => {
      if (api.tx(label, (pp) => fn(pp))) return true;
      const reason = api.lastBlockReason() ?? "";
      if (/pindah wilayah/i.test(reason) && /konfirmasi/i.test(reason)) {
        openDialog({
          title: "Pindah wilayah Multi RAB?",
          message: `${reason}\n\nLanjutkan pemindahan? Harga tiap sheet tetap milik sheet-nya; hanya kode wilayah efektif yang berubah.`,
          okLabel: "Pindahkan",
          onOk: () => {
            if (!api.tx(label, (pp) => fn(pp, { izinkanPindahWilayah: true }))) toast(api.lastBlockReason() ?? "Pemindahan ditolak");
          },
        });
        return false;
      }
      toast(reason ? `${label} ditolak: ${reason}` : `${label} ditolak`);
      return false;
    },
    [api],
  );

  const switchTo = useCallback(
    (id: string) => {
      if (!mr || id === activeId) return;
      if (runTx("Pindah RAB", (pp) => api.switchSheet(pp, id))) {
        setOpenTabs({ ...openTabs, [id]: true });
        setSelectedId(id);
      }
    },
    [mr, activeId, runTx, api, openTabs, setOpenTabs, setSelectedId],
  );

  const toggleRow = useCallback(
    (id: string) => {
      const next = { ...collapsed };
      if (next[id]) delete next[id];
      else next[id] = true;
      setCollapsed(next);
    },
    [collapsed, setCollapsed],
  );

  const focusRow = useCallback((id: string) => setFocusedId(id), []);

  const pickRow = useCallback(
    (id: string, kind: NodeKind) => {
      setSelectedId(id);
      if (kind === "rab") switchTo(id);
    },
    [setSelectedId, switchTo],
  );

  const parentFor = useCallback((): string | null => {
    let row: TreeRow | undefined = selRow;
    while (row) {
      if (row.node.kind !== "rab") return row.node.id;
      row = row.parentIndex === null ? undefined : rows[row.parentIndex];
    }
    return null;
  }, [selRow, rows]);

  const createNode = useCallback(
    (kind: NodeKind) => {
      const parentId = parentFor();
      const parentRow = parentId ? rows.find((r) => r.node.id === parentId) : undefined;
      if (parentRow?.lockedBy) return toast(`Tidak dapat menambah di bawah "${parentRow.lockedBy.name}" yang terkunci`);
      const parentArea = parentRow?.area ?? "";
      openDialog({
        title: `Tambah ${kind === "lokasi" ? "Lokasi" : kind === "gedung" ? "Gedung" : "RAB"}`,
        message: parentId ? `Di bawah: ${pathOf(rows, parentId).join(" / ")}` : "Di akar proyek",
        fields: [
          { key: "name", label: "Nama", value: `${kind === "lokasi" ? "Lokasi" : kind === "gedung" ? "Gedung" : "RAB"} baru` },
          { key: "area", label: "Kode wilayah 4 digit (opsional)", value: parentArea },
        ],
        okLabel: "Tambah",
        onOk: (v) => {
          const errs = validateNodeDraft({ kind, name: v.name, area: v.area, parentId }, rows);
          if (errs.length) return toast(errs[0]);
          const node: MultiNodeLike = { id: newNodeId(), parentId, kind, name: v.name.trim(), area: v.area.trim() || undefined };
          if (runTx(`Tambah ${node.kind}`, (pp) => api.addNode(pp, node))) {
            setSelectedId(node.id);
            if (parentId) {
              const next = { ...collapsed };
              delete next[parentId];
              setCollapsed(next);
            }
          }
        },
      });
    },
    [parentFor, rows, runTx, api, collapsed, setCollapsed, setSelectedId],
  );

  const renameNode = useCallback(
    (id: string) => {
      const row = rows.find((r) => r.node.id === id);
      if (!row) return;
      if (row.lockedBy) return toast(`Terkunci oleh "${row.lockedBy.name}"`);
      openDialog({
        title: "Ganti nama / wilayah",
        fields: [
          { key: "name", label: "Nama", value: row.node.name },
          { key: "area", label: "Kode wilayah 4 digit (kosongkan = warisan induk)", value: row.node.area ?? "" },
        ],
        okLabel: "Simpan",
        onOk: (v) => {
          const errs = validateNodeDraft({ kind: row.node.kind, name: v.name, area: v.area, parentId: row.node.parentId }, rows, id);
          if (errs.length) return toast(errs[0]);
          runAreaTx("Ubah node", (pp, opts) => api.updateNode(pp, id, { name: v.name.trim(), area: v.area.trim() || undefined }, opts));
        },
      });
    },
    [rows, runAreaTx, api],
  );

  const removeNode = useCallback(
    (id: string) => {
      const row = rows.find((r) => r.node.id === id);
      if (!row) return;
      const impact = deleteImpact(rows, sheets, id);
      if (impact.lockedBy) return toast(`Tidak dapat menghapus: terkunci oleh "${impact.lockedBy.name}"`);
      if (row.node.kind === "rab" && sheets.length <= 1) return toast("Tidak dapat menghapus satu-satunya RAB — minimal satu sheet harus tetap ada");
      openDialog({
        title: "Hapus node Multi RAB",
        message: impact.message,
        danger: true,
        okLabel: "Hapus",
        onOk: () => {
          if (runTx("Hapus node", (pp) => api.removeNode(pp, id))) {
            const next = { ...openTabs };
            delete next[id];
            setOpenTabs(next);
          }
        },
      });
    },
    [rows, sheets, openTabs, runTx, api, setOpenTabs],
  );

  const lockNode = useCallback(
    (id: string) => {
      const row = rows.find((r) => r.node.id === id);
      if (!row) return;
      if (row.lockedBy && row.lockedBy.id !== id) return toast(`Terkunci oleh induk "${row.lockedBy.name}" — buka kunci di sana`);
      runTx(row.node.locked ? "Buka kunci" : "Kunci node", (pp) => api.updateNode(pp, id, { locked: !row.node.locked }));
    },
    [rows, runTx, api],
  );

  const moveTo = useCallback(
    (id: string, parentId: string | null, index: number) => {
      if (runAreaTx("Pindah node", (pp, opts) => api.moveNode(pp, id, parentId, index, opts)) && parentId) {
        const next = { ...collapsed };
        delete next[parentId];
        setCollapsed(next);
      }
    },
    [runAreaTx, api, collapsed, setCollapsed],
  );

  const onDropRow = useCallback(
    (overId: string, zone: DropHint["zone"]) => {
      if (!draggingId) return;
      const plan = dropPlan(rows, draggingId, overId, zone);
      setDraggingId(null);
      setDropHint(null);
      if (!plan.ok) return toast(plan.reason ?? "Tidak dapat memindah");
      moveTo(draggingId, plan.parentId ?? null, plan.index ?? Number.MAX_SAFE_INTEGER);
    },
    [draggingId, rows, moveTo],
  );

  const onTreeKey = useCallback(
    (e: React.KeyboardEvent<HTMLElement>, id: string) => {
      const act = treeKeyAction(rows, visible, id, e.key, collapsed, e.altKey);
      if (act.reason) {
        e.preventDefault();
        return toast(act.reason);
      }
      if (!act.focusId && !act.toggle && !act.activate && !act.rename && !act.remove && !act.move) return;
      e.preventDefault();
      if (act.focusId) {
        setFocusedId(act.focusId);
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-testid="multi-node-${act.focusId}"]`)?.focus());
      }
      if (act.toggle) toggleRow(act.toggle);
      if (act.activate) pickRow(act.activate, rows.find((r) => r.node.id === act.activate)?.node.kind ?? "rab");
      if (act.rename) renameNode(act.rename);
      if (act.remove) removeNode(act.remove);
      if (act.move) moveTo(act.move.id, act.move.parentId, act.move.index);
    },
    [rows, visible, collapsed, toggleRow, pickRow, renameNode, removeNode, moveTo],
  );

  const validate = useCallback(() => {
    const msgs = api.validateMulti(p);
    setIssues(msgs);
    toast(msgs.length ? `${msgs.length} masalah struktur Multi RAB` : "Struktur Multi RAB valid");
  }, [api, p]);

  const onSearchPick = useCallback(
    (sheetId: string, itemId: string) => {
      switchTo(sheetId);
      selectItem(itemId, true);
      setSearchOpen(false);
    },
    [switchTo],
  );

  const menu = useCallback(
    (e: RMouseEvent<HTMLButtonElement>) => {
      const items: MenuItem[] = [
        { head: "Buat" },
        { label: "Lokasi baru…", run: () => createNode("lokasi") },
        { label: "Gedung baru…", run: () => createNode("gedung") },
        { label: "RAB baru…", run: () => createNode("rab") },
        { sep: true },
        { label: "Ganti nama node…", run: () => selRow && renameNode(selRow.node.id), disabled: !selRow },
        { label: "Hapus node…", run: () => selRow && removeNode(selRow.node.id), disabled: !selRow, danger: true },
        { label: "Kunci / buka kunci", run: () => selRow && lockNode(selRow.node.id), disabled: !selRow },
        { sep: true },
        { label: "Tutup tab selain aktif", run: () => setOpenTabs(activeId ? { [activeId]: true } : {}) },
        { label: "Lipat semua", run: () => setCollapsed(Object.fromEntries(rows.filter((r) => r.hasChildren).map((r) => [r.node.id, true]))) },
        { label: "Buka semua", run: () => setCollapsed({}) },
        { sep: true },
        { label: "Periksa struktur Multi RAB", run: validate },
        { label: "Lipat Navigator", run: () => setNavCollapsed(true) },
      ];
      openMenu(e, items);
    },
    [createNode, selRow, renameNode, removeNode, lockNode, setOpenTabs, activeId, setCollapsed, rows, validate, setNavCollapsed],
  );

  const doDock = useCallback(
    (kind: "detach" | "autohide" | "dock") => {
      const ok = kind === "detach" ? multiNavDock.detach() : kind === "autohide" ? multiNavDock.autoHide() : multiNavDock.dock();
      if (ok) return;
      // Sebelum A12 mendaftarkan panel dock: auto-hide tetap bekerja di dokumen
      // sebagai lipatan ke rail; lepas penuh menunggu integrasi dock.
      if (kind === "autohide") {
        setNavCollapsed(true);
        toast("Navigator dilipat ke rail (auto-hide dokumen). Panel dock mandiri aktif setelah integrasi A12.");
        return;
      }
      toast("Panel Navigator belum terdaftar pada dock build ini — integrasi A12 diperlukan");
    },
    [setNavCollapsed],
  );

  if (!mr) {
    return (
      <section className="multi-navpanel" data-testid="multi-navigator" aria-label="Navigator Proyek">
        <div className="multi-enable" data-testid="multi-enable">
          <div className="multi-enable-ico"><FolderTree /></div>
          <h3>Navigator Proyek</h3>
          <p>Navigator Multi RAB tampil setelah Multi RAB diaktifkan dari panel Multi RAB.</p>
        </div>
      </section>
    );
  }

  const paramRow = selRow;
  const paramSheet = paramRow ? sheets.find((s) => s.node.id === paramRow.node.id) : undefined;
  const areas = Array.from(new Set(rows.map((r) => r.area).filter(Boolean)));

  return (
    <section className="multi-navpanel" data-testid="multi-navigator" aria-label="Navigator Proyek">
      <header className="multi-head multi-navpanel-head">
        <div className="multi-brand" data-testid="multi-nav-header">
          <FolderTree />
          <b>Navigator Proyek</b>
          <span className="multi-sub" title={activePath.join(" / ")}>
            {activePath.length > 1 ? activePath.slice(0, -1).join(" / ") : "Akar proyek"} / <strong>{activeName}</strong>
          </span>
          {area && <span className="multi-chip" data-testid="multi-nav-area">Wilayah {area}</span>}
          {locked && <span className="multi-chip warn" data-testid="multi-nav-locked">Terkunci</span>}
        </div>
        <span className="grow" />
        <span className="multi-muted" data-testid="multi-nav-cost" title="Nilai baris sheet aktif">
          Rp {rp(computed.total)}
        </span>
        <button type="button" className="multi-icon" data-testid="multi-nav-collapse" aria-expanded={!navCollapsed} aria-label={navCollapsed ? "Buka Navigator" : "Lipat Navigator"} title={navCollapsed ? "Buka Navigator" : "Lipat Navigator (auto-hide)"} onClick={() => setNavCollapsed(!navCollapsed)}>
          {navCollapsed ? <ChevronDown /> : <ChevronUp />}
        </button>
        {standalone && (
          <>
            <button type="button" className="multi-icon" data-testid="multi-nav-autohide" aria-label="Auto-hide Navigator" title="Auto-hide ke tepi seperti Database Master" onClick={() => doDock("autohide")}>
              <Pin />
            </button>
            <button type="button" className="multi-icon" data-testid="multi-nav-detach" aria-label="Lepas Navigator" title="Lepas menjadi panel/jendela dock sendiri" onClick={() => doDock("detach")}>
              <ExternalLink />
            </button>
          </>
        )}
        {onClose && (
          <button type="button" className="multi-icon" data-testid="multi-nav-close" aria-label="Tutup Navigator" onClick={onClose}>
            <X />
          </button>
        )}
      </header>

      <div className="multi-navpanel-tabs" role="tablist" aria-label="Tab Navigator Proyek" data-testid="multi-nav-tabs">
        {NAV_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`multi-nav-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`multi-nav-pane-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={cls("multi-navpanel-tab", tab === t.id && "on")}
            data-testid={`multi-nav-tab-${t.id}`}
            onClick={() => {
              setTab(t.id);
              setNavCollapsed(false);
            }}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.id === "proyek" && <em>{fmt(nodes.length, 0)}</em>}
            {t.id === "pekerjaan" && <em>{fmt(activeItems.length, 0)}</em>}
            {t.id === "parameter" && issueCount > 0 && <em className="warn">{issueCount}</em>}
          </button>
        ))}
        <span className="grow" />
        <button type="button" className="multi-icon" data-testid="multi-nav-menu" aria-label="Menu Navigator" onClick={menu}>
          ⋯
        </button>
      </div>

      {navCollapsed ? (
        <div className="multi-navrail" data-testid="multi-nav-rail">
          <span className="multi-muted">Navigator terlipat. Klik tab untuk membuka.</span>
        </div>
      ) : (
        <div className="multi-navpanel-body">
          {issues.length > 0 && <MultiIssues messages={issues} onClose={() => setIssues([])} />}

          {tab === "proyek" && (
            <div className="multi-navpane" role="tabpanel" id="multi-nav-pane-proyek" aria-labelledby="multi-nav-tab-proyek" data-testid="multi-nav-pane-proyek">
              <div className="multi-nav-tools" role="toolbar" aria-label="Kelola node Multi RAB">
                <button type="button" className="multi-btn" data-testid="multi-new-lokasi" title="Tambah lokasi" onClick={() => createNode("lokasi")}>Lokasi</button>
                <button type="button" className="multi-btn" data-testid="multi-new-gedung" title="Tambah gedung" onClick={() => createNode("gedung")}>Gedung</button>
                <button type="button" className="multi-btn" data-testid="multi-new-rab" title="Tambah RAB" onClick={() => createNode("rab")}>RAB</button>
                <button type="button" className="multi-btn" data-testid="multi-rename" disabled={!selRow} onClick={() => selRow && renameNode(selRow.node.id)}>Ganti</button>
                <button type="button" className="multi-btn danger" data-testid="multi-delete" disabled={!selRow} onClick={() => selRow && removeNode(selRow.node.id)}>Hapus</button>
                <MultiLockButton
                  locked={!!selRow?.lockedBy}
                  inherited={!!selRow?.lockedBy && selRow.lockedBy.id !== selRow.node.id}
                  onToggle={() => selRow && lockNode(selRow.node.id)}
                />
              </div>
              <MultiTree
                visible={visible}
                selectedId={selRow?.node.id ?? null}
                focusedId={focusedId ?? selRow?.node.id ?? visible[0]?.node.id ?? null}
                collapsed={collapsed}
                draggingId={draggingId}
                dropHint={dropHint}
                onFocusRow={focusRow}
                onSelectRow={pickRow}
                onToggleRow={toggleRow}
                onKeyDown={onTreeKey}
                onDragStart={setDraggingId}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropHint(null);
                }}
                onDragOverRow={(id, zone) => {
                  if (draggingId && (dropHint?.overId !== id || dropHint.zone !== zone)) setDropHint({ overId: id, zone });
                }}
                onDropRow={onDropRow}
              />
              <MultiKeyHint>Seret node, atau gunakan Alt+↑/↓ (urut), Alt+→ (masukkan), Alt+← (keluarkan).</MultiKeyHint>
            </div>
          )}

          {tab === "pekerjaan" && (
            <div className="multi-navpane" role="tabpanel" id="multi-nav-pane-pekerjaan" aria-labelledby="multi-nav-tab-pekerjaan" data-testid="multi-nav-pane-pekerjaan">
              <div className="multi-nav-sheetline">
                <MultiSheetChip kind={activeSheet?.node.kind ?? "rab"} name={activeName} area={area} nItems={activeItems.length} locked={locked} />
                <span className="multi-muted">{fmt(activeItems.length, 0)} baris</span>
              </div>
              <div className="multi-nav-actions">
                <button type="button" className={cls("multi-btn", searchOpen && "on")} data-testid="multi-search-toggle" aria-pressed={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
                  <Search /> Cari lintas RAB
                </button>
                <button type="button" className={cls("multi-btn", compareOpen && "on")} data-testid="multi-compare-toggle" aria-pressed={compareOpen} onClick={() => setCompareOpen(!compareOpen)}>
                  Bandingkan
                </button>
                <span className="grow" />
                <button type="button" className="multi-btn" data-testid="multi-nav-to-active" onClick={() => selectItem(activeId, true)} disabled={!activeId}>
                  Tampilkan RAB aktif
                </button>
              </div>
              {searchOpen && <MultiSearch query={query} result={searchResult} onQuery={setQuery} onPick={onSearchPick} />}
              {compareOpen && (
                <MultiCompare
                  sheets={sheets.map((s) => ({ id: s.node.id, name: s.node.name }))}
                  a={compareA || activeId}
                  b={compareB}
                  onA={setCompareA}
                  onB={setCompareB}
                  onSwap={() => {
                    setCompareA(compareB || activeId);
                    setCompareB(compareA || activeId);
                  }}
                  result={compareResult}
                />
              )}
              <label className="multi-search-box multi-nav-filter">
                <Search />
                <input
                  value={kerjaFilter}
                  aria-label="Saring pekerjaan sheet aktif"
                  placeholder="Saring pekerjaan sheet aktif…"
                  data-testid="multi-kerja-filter"
                  onChange={(e) => setKerjaFilter(e.target.value)}
                />
                {kerjaFilter && (
                  <button type="button" aria-label="Bersihkan saringan" onClick={() => setKerjaFilter("")}>
                    <X />
                  </button>
                )}
              </label>
              <ul className="multi-item-list" data-testid="multi-item-list">
                {filteredItems.slice(0, 500).map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      className={cls("multi-item", it.type === "group" && "grp")}
                      data-testid={`multi-item-${it.id}`}
                      style={{ paddingLeft: 6 + (it.level ?? 0) * 12 }}
                      title={`${it.name}${it.unit ? ` · ${it.unit}` : ""}`}
                      onClick={() => selectItem(it.id, true)}
                    >
                      <span className="multi-item-kind">{it.type === "group" ? "Bab" : "Item"}</span>
                      <span className="multi-name">{it.name || "(tanpa uraian)"}</span>
                      {it.unit && <span className="multi-tag">{it.unit}</span>}
                    </button>
                  </li>
                ))}
                {!filteredItems.length && <li className="multi-muted multi-empty-line">Tidak ada pekerjaan yang cocok.</li>}
              </ul>
              {filteredItems.length > 500 && <p className="multi-muted">Menampilkan 500 dari {fmt(filteredItems.length, 0)} baris.</p>}
            </div>
          )}

          {tab === "parameter" && (
            <div className="multi-navpane multi-params" role="tabpanel" id="multi-nav-pane-parameter" aria-labelledby="multi-nav-tab-parameter" data-testid="multi-nav-pane-parameter">
              <dl data-testid="multi-param">
                <dt>Jenis</dt>
                <dd>{paramRow ? KIND_LABEL[paramRow.node.kind] : "—"}</dd>
                <dt>Nama</dt>
                <dd data-testid="multi-param-name">{paramRow?.node.name ?? "—"}</dd>
                <dt>Jalur</dt>
                <dd>{paramRow ? pathOf(rows, paramRow.node.id).join(" / ") || "Akar proyek" : "—"}</dd>
                <dt>Kode wilayah</dt>
                <dd data-testid="multi-param-area">{paramRow?.area || "—"}</dd>
                <dt>Kunci</dt>
                <dd data-testid="multi-param-lock">{paramRow?.lockedBy ? `Terkunci oleh ${paramRow.lockedBy.name}` : "Tidak terkunci"}</dd>
                <dt>Mode</dt>
                <dd>{paramRow?.node.mode ?? "bebas"}</dd>
                <dt>Template</dt>
                <dd>{paramRow?.node.templateId ?? "—"}</dd>
                <dt>Isi RAB</dt>
                <dd>{paramSheet ? `${fmt((paramSheet.project.items ?? []).length, 0)} baris` : "bukan sheet RAB"}</dd>
                <dt>Sheet aktif</dt>
                <dd>{activeName}</dd>
              </dl>
              <div className="multi-nav-actions">
                <button type="button" className="multi-btn" data-testid="multi-param-rename" disabled={!paramRow} onClick={() => paramRow && renameNode(paramRow.node.id)}>Ganti nama / wilayah</button>
                <button type="button" className="multi-btn" data-testid="multi-param-lock" disabled={!paramRow} onClick={() => paramRow && lockNode(paramRow.node.id)}>
                  {paramRow?.lockedBy ? "Buka kunci" : "Kunci"}
                </button>
                <button type="button" className="multi-btn" data-testid="multi-param-validate" onClick={validate}>
                  <TriangleAlert /> Periksa struktur
                </button>
              </div>
              <h4 className="multi-param-h">Ringkasan Multi RAB</h4>
              <p className="multi-muted" data-testid="multi-param-summary">
                {fmt(nodes.length, 0)} node · {fmt(sheets.length, 0)} RAB · {fmt(areas.length, 0)} wilayah
                {issueCount > 0 ? ` · ${issueCount} baris perlu diperiksa` : ""}
              </p>
              <p className="multi-muted small">
                Tab Proyek mengatur struktur; tab Pekerjaan menelusuri isi sheet aktif; tab Parameter menampilkan sifat node terpilih.
                Navigator dapat dilipat, di-auto-hide, atau dilepas sebagai panel dock sendiri lewat tombol di kepala panel.
              </p>
            </div>
          )}
        </div>
      )}

      <footer className="multi-foot" data-testid="multi-nav-foot">
        <span>{fmt(nodes.length, 0)} node · {fmt(sheets.length, 0)} RAB · {fmt(tabViews.length, 0)} tab</span>
        <span className="grow" />
        <span className="multi-muted">{activeName}{locked ? " · terkunci" : ""}</span>
      </footer>
    </section>
  );
}
