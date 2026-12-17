"use client";
// Dokumen RAB — treegrid profesional: virtualisasi, seleksi rentang (Shift/Ctrl/drag), fill handle,
// formula bar, pemilih AHSP, filter cepat, kepadatan baris, zoom, freeze No+Nama.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPE, type ReactNode } from "react";
import {
  ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, Columns3, Copy, LayoutTemplate, LocateFixed, Plus, Rows2, Search, Trash2, TriangleAlert, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp } from "@/core/format";
import { usePersistScroll } from "@/core/store";
import { ALL_COLS, COL_MAP, EDITABLE_COLS, cellRaw, selToTSV, analyzePaste, type CellVerValue, type ColDef, type GridSel } from "./gridIO";
import { AHSP_MAP, TEMPLATE_BAB } from "@/data/master";
import type { Row } from "@/domain/compute";
import { summaryFromComputeSuccess, useVersionedRows, versionedAnalysisSync, type NextComputeRow, type VersionedSummaryState } from "@/adapters/compute";
import { projectAhsp } from "@/domain/compute";
import { parseNumeric } from "@/domain/formula";
import { exportTaxMarker } from "./exportFiles";
import { cmdItem } from "@/registry/commands";
import { appStore, openMenu, toast, type MenuItem } from "@/state/app";
import { openPanel, revealOpenTab } from "@/state/layout";
import { duplicateRows, mutate, newItemId, useComputed, useProject } from "@/state/project";
import { getSel, getUi, isLocked, pkey, selectItem, setUi, usePUi, useSel, useUi } from "@/state/ui";
import {
  addAndEdit, cancelEdit, commitEdit, getEdit, moveSelected, setAllCollapsed, setVisibleRows,
  RAB_DEFAULT_ORDER, startEdit, toggleCollapse, type EditDraft, gridHooks,
} from "./rabActions";
import type { Project } from "@/domain/types";

const DENSITY = { compact: { h: 19, fs: 11 }, standard: { h: 24, fs: 12 }, comfortable: { h: 31, fs: 12.5 } } as const;
const EMPTY: Record<string, never> = {};
const UNITS = ["m³", "m²", "m'", "kg", "unit", "bh", "ttk", "ls", "set", "bln", "OH"];
const rabApi: { moveSel: (d: number) => void; moveCol: (d: number) => void; focus: () => void } = { moveSel: () => {}, moveCol: () => {}, focus: () => {} };

// ---------- Baris ----------
interface RowProps {
  r: Row;
  ri: number;
  selCols: [number, number][] | undefined;
  activeCol: number | null;
  isActiveRow: boolean;
  colKeys: string[];
  cols: ColDef[];
  edit: EditDraft | null;
  collapsed: boolean;
  total: number;
  notes: Record<string, string>;
  /** Baris kanonis (L95) dari respons versioned yang sama dengan total resmi; null bila mesin belum ok. */
  vrow: NextComputeRow | null;
  vok: boolean;
  /** Label mesin / alasan ketiadaan angka kanonis, untuk title sel harga. */
  vtitle: string;
}
const RowView = memo(function RowView({ r, ri, selCols, activeCol, isActiveRow, colKeys, cols, edit, collapsed, total, notes, vrow, vok, vtitle }: RowProps) {
  const g = r.type === "group";
  const sev = r.issues.some((i) => i.sev === "error") ? "error" : r.issues.some((i) => i.sev === "warn") ? "warn" : null;
  const inSel = (ci: number) => !!selCols?.some(([a, b]) => ci >= a && ci <= b);
  const cell = (k: ColDef, ci: number, content: ReactNode, extra?: string, style?: CSSProperties) => (
    <div key={k.k} role="gridcell" data-col={k.k} className={cls("rc", `c-${k.k}`, k.k === "no" && "sk0", k.k === "name" && "sk1", k.num && "num", extra, isActiveRow && activeCol === ci && "cur", inSel(ci) && "insel", edit && edit.col === k.k && edit.error && "has-err")} style={style}>
      {edit && edit.col === k.k ? <CellEditor draft={edit} col={k} list={k.k === "unit" ? "unit-list" : undefined} /> : content}
    </div>
  );
  return (
    <div role="row" aria-level={r.level + 1} aria-expanded={g ? !collapsed : undefined} aria-selected={isActiveRow} className={cls("rr", "abs", g ? `g g${Math.min(r.level, 2)}` : "it", isActiveRow && "sel")} data-row={r.id} data-ri={ri} style={{ "--ri": ri } as CSSProperties}>
      {cols.map((k, ci) => {
        switch (k.k) {
          case "no":
            return cell(k, ci, r.no);
          case "wbs":
            return cell(k, ci, r.path);
          case "code":
            return cell(k, ci, r.item.code ?? "");
          case "name":
            return cell(
              k,
              ci,
              <>
                {g ? (
                  <button className="tw" data-tw tabIndex={-1} title={collapsed ? "Buka kelompok (Spasi)" : "Lipat kelompok (Spasi)"}>
                    {collapsed ? <ChevronDown style={{ transform: "rotate(-90deg)" }} /> : <ChevronDown />}
                  </button>
                ) : (
                  <span className="tw-sp" />
                )}
                <span className={cls("tx", !r.name && "ph")} title={r.name}>
                  {r.name || (g ? "(kelompok tanpa nama)" : "(uraian pekerjaan)")}
                </span>
                {g && collapsed && <span className="cnt">{r.nItems} pekerjaan</span>}
                {sev && (
                  <button
                    type="button"
                    className={cls("iss", sev)}
                    tabIndex={-1}
                    aria-label={r.issues.map((i) => i.msg).join("; ")}
                    title={`${r.issues.map((i) => i.msg).join("\n")}\n(klik untuk membuka panel Validasi)`}
                    onClick={(e) => { e.stopPropagation(); selectItem(r.id); openPanel("tool.valid"); }}
                  >
                    <TriangleAlert />
                  </button>
                )}
              </>,
              "txc",
              { paddingLeft: 4 + r.level * 14 },
            );
          case "ahsp":
            return cell(k, ci, g ? "" : r.ahsp);
          case "unit":
            return cell(k, ci, g ? "" : r.unit);
          case "vol":
            return cell(
              k,
              ci,
              g ? (
                ""
              ) : (
                <>
                  {r.src === "bim" && <i className="tg bim" title="Volume dari elemen model (simulasi)">BIM</i>}
                  {r.src === "rinci" && <i className="tg" title={`Volume dari Rincian Volume (${r.item.vol?.length ?? 0} baris)`}>Σ</i>}
                  {r.item.qtyExpr && r.src !== "rinci" && r.src !== "bim" && <i className="tg fx" aria-hidden title={`Rumus: ${r.item.qtyExpr}`} />}
                  <span className={cls(r.volume === 0 && !r.item.vol?.length && !r.item.qtyExpr && "zero")}>{fmt(vok && vrow ? vrow.qty : r.volume, 2)}</span>
                </>
              ),
            );
          case "price":
            return cell(
              k,
              ci,
              g ? (
                ""
              ) : !vok || !vrow ? (
                <span className="ph-num" title={vtitle}>—</span>
              ) : !r.ahsp && r.item.price === undefined ? (
                <span className="ph-num" title="Harga satuan belum diisi — ketik angka atau pilih Kode AHSP">—</span>
              ) : (
                <>
                  {!r.ahsp && vrow.hsp > 0 && <i className="tg" title="Harga langsung">L</i>}
                  {fmt(vrow.hsp, 2)}
                </>
              ),
            );
          case "total":
            return cell(k, ci, vok && vrow ? fmt(vrow.amount, 2) : <span className="ph-num" title={vtitle}>—</span>);
          case "bobot":
            return cell(k, ci, vok && vrow && total > 0 ? fmt((vrow.amount / total) * 100, 2) : "");
          case "vsource":
            return cell(k, ci, r.src === "bim" ? "Model BIM" : r.src === "rinci" ? "Rincian" : "Input");
          case "psource":
            return cell(k, ci, r.ahsp ? "AHSP" : (vrow ? vrow.hsp > 0 : r.price > 0) ? "Langsung" : "");
          case "status":
            return cell(k, ci, sev === "error" ? "✕" : sev === "warn" ? "!" : "✓", sev ? sev : "okstat");
          case "tax":
            return cell(k, ci, exportTaxMarker(r.item), exportTaxMarker(r.item) === "NONPPN" ? "nonppn" : undefined);
          case "loc":
            return cell(k, ci, r.item.loc ?? "");
          case "level":
            return cell(k, ci, String(r.level));
          case "note":
            return cell(k, ci, notes[r.id] ?? "", "notecell");
          case "cat":
            return cell(k, ci, r.item.cat ?? "");
          default:
            return cell(k, ci, "");
        }
      })}
    </div>
  );
});

// ---------- Editor sel dengan pemilih AHSP ----------
function CellEditor({ draft, col, list }: { draft: EditDraft; col: ColDef; list?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [hi, setHi] = useState(0);
  const [popClosed, setPopClosed] = useState(false);
  const p = useProject();
  const isAhsp = col.k === "ahsp";
  const hits = useMemo(() => {
    if (!isAhsp || !p) return [] as { code: string; name: string; unit: string; hsp: number | null }[];
    const q = draft.value.trim().toLowerCase();
    return projectAhsp(p).filter((a) => !q || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((a) => {
        // HSP picker dari mesin berversi (L95); null = belum tersedia di jalur ini (ditulis "—", bukan angka legacy).
        const va = versionedAnalysisSync(p, a.code);
        return { code: a.code, name: a.name, unit: a.unit, hsp: va.status === "ok" ? va.hsp : null };
      });
  }, [isAhsp, draft.value, p]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el.value.length > 1) el.select();
  }, []);
  // Reset sorotan picker dilakukan di onChange pengetikan (bukan setState saat render,
  // yang memicu render ganda). Nilai dari formula bar tetap aman: pick() menjaga hits[hi].
  useEffect(() => {
    popRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" });
  }, [hi]);
  const pick = (code: string) => {
    setUi(pkey("edit"), { id: draft.id, col: draft.col, value: code });
    if (commitEdit()) {
      rabApi.moveSel(1);
      rabApi.focus();
    }
  };
  const showPop = isAhsp && hits.length > 0 && !popClosed;
  return (
    <>
      <input
        ref={ref}
        className={cls("cell-ed", col.num && "num", draft.error && "err")}
        aria-invalid={!!draft.error}
        value={draft.value}
        aria-label={col.t}
        list={!isAhsp ? list : undefined}
        spellCheck={false}
        autoComplete="off"
        title={draft.error ? `Galat: ${draft.error} — perbaiki atau tekan Esc` : "Enter = konfirmasi & turun · Shift+Enter = naik · Tab = ke kanan · Shift+Tab = ke kiri · Esc = batal"}
        onChange={(e) => { setHi(0); setPopClosed(false); setUi(pkey("edit"), { id: draft.id, col: draft.col, value: e.target.value }); }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (showPop) {
            if (e.key === "ArrowDown") return void (e.preventDefault(), setHi(Math.min(hits.length - 1, hi + 1)));
            if (e.key === "ArrowUp") return void (e.preventDefault(), setHi(Math.max(0, hi - 1)));
            if (e.key === "Enter" && draft.value.trim().length > 0 && hits[hi]) {
              e.preventDefault();
              pick(hits[hi].code);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setPopClosed(true);
              return;
            }
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (commitEdit()) {
              rabApi.moveSel(e.shiftKey ? -1 : 1);
              rabApi.focus();
            } else {
              ref.current?.focus({ preventScroll: true });
              ref.current?.select();
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelEdit();
            rabApi.focus();
          } else if (e.key === "Tab") {
            e.preventDefault();
            if (commitEdit()) {
              rabApi.moveCol(e.shiftKey ? -1 : 1);
              rabApi.focus();
            } else {
              ref.current?.focus({ preventScroll: true });
            }
          }
        }}
      />
      {draft.error && (
        <div className="cell-err" role="alert">
          <TriangleAlert />
          <span>{draft.error} — perbaiki atau tekan Esc</span>
        </div>
      )}
      {showPop && (
        <div className="ahsp-pop" ref={popRef}>
          <div className="ahsp-pop-h">Analisa — ↑↓ pilih · Enter pakai · Esc tutup daftar</div>
          {hits.map((a, i) => (
            <button key={a.code} data-i={i} type="button" className={cls("ahsp-hit", i === hi && "on")} onMouseEnter={() => setHi(i)} onPointerDown={(e) => (e.preventDefault(), pick(a.code))}>
              <span className="code">{a.code}</span>
              <span className="nm">{a.name}</span>
              <span className="meta">
                {a.unit} · {a.hsp === null ? "HSP — (mesin belum tersedia)" : `Rp ${fmt(a.hsp, 0)}`}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function FormulaBar({ p, activeCell, edit }: { p: Project; activeCell: { id: string; col: string } | null; edit: EditDraft | null }) {
  const c = useComputed();
  const vresp = useVersionedRows(p);
  const [show] = useUi<boolean>("rab.formulabar", true);
  if (!show) return null;
  const row = activeCell && c ? c.byId.get(activeCell.id) : null;
  const vmap: Map<string, CellVerValue> | undefined = vresp.status === "ok"
    ? new Map(vresp.response.rows.map((r) => [r.id, { qty: r.qty, hsp: r.hsp, amount: r.amount }]))
    : undefined;
  const raw = row && activeCell ? cellRaw(row, activeCell.col, p, vmap) : "";
  const col = activeCell ? COL_MAP.get(activeCell.col) : null;
  const canEdit = !!activeCell && !!row && COL_MAP.get(activeCell.col)?.editable === "cell" && (row.type === "item" || activeCell.col === "name");
  return (
    <div className="fbar">
      <span className="faddr" title="Sel aktif — ketik langsung atau tekan F2">
        <b>{row ? row.path : "—"}</b>
        <em>{col?.t ?? ""}</em>
      </span>
      <button className="fbtn" data-act="fb-cancel" disabled={!edit} aria-label="Batalkan edit sel" title="Batal (Esc)" onClick={() => { cancelEdit(); rabApi.focus(); }}>
        ✕
      </button>
      <button className="fbtn ok" data-act="fb-commit" disabled={!edit} aria-label="Konfirmasi edit sel" title="Konfirmasi (Enter)" onClick={() => { if (commitEdit()) rabApi.focus(); }}>
        ✓
      </button>
      <span className="ffx" aria-hidden>fx</span>
      <input
        className={cls("finput", edit?.error && "err")}
        data-fbar
        aria-label="Formula bar — nilai sel aktif (Enter konfirmasi, Tab pindah, Esc batal)"
        value={edit?.value ?? raw}
        readOnly={!canEdit}
        placeholder="Nilai / rumus… (mis. =30*((0,6+0,5)/2)*1*1)"
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          const ac = activeCell;
          if (!getEdit() && ac && canEdit) startEdit(ac.id, ac.col, e.target.value);
        }}
        onChange={(e) => {
          const ed = getEdit();
          if (ed) setUi(pkey("edit"), { id: ed.id, col: ed.col, value: e.target.value });
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            if (commitEdit()) {
              rabApi.moveSel(e.shiftKey ? -1 : 1);
              rabApi.focus();
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelEdit();
            rabApi.focus();
          } else if (e.key === "Tab") {
            e.preventDefault();
            if (commitEdit()) {
              rabApi.moveCol(e.shiftKey ? -1 : 1);
              rabApi.focus();
            }
          }
        }}
      />
      <span className="fsrc" title="Asal nilai">
        {activeCell?.col === "vol" && row
          ? row.item.vol?.length
            ? `dari Rincian Volume (${row.item.vol.length} baris)`
            : row.item.qtyExpr
              ? `rumus tersimpan ${row.item.qtyExpr}`
              : "input langsung"
          : activeCell?.col === "price" && row
            ? row.ahsp
              ? `AHSP ${row.ahsp}`
              : row.item.priceExpr
                ? `rumus tersimpan ${row.item.priceExpr}`
                : "harga langsung"
            : ""}
      </span>
    </div>
  );
}

const QUICK_FILTER: [string, string][] = [
  ["all", "Semua pekerjaan"],
  ["vol0", "Volume kosong"],
  ["price0", "Harga kosong"],
  ["noas", "Tanpa AHSP"],
  ["dl", "Harga langsung"],
  ["iss", "Bermasalah"],
  ["note", "Ada catatan"],
];

function stepMatch(d: 1 | -1, filter: string, c: import("@/domain/compute").Computed | null, visible: Row[], curId: string | null) {
  if (!c || !filter.trim()) return toast("Isi kata pencarian terlebih dahulu");
  const q = filter.toLowerCase();
  const hits = visible.filter((r) => c.byId.get(r.id)?.name.toLowerCase().includes(q) || c.byId.get(r.id)?.ahsp.toLowerCase().includes(q)).map((r) => r.id);
  if (!hits.length) return toast("Tidak ada hasil");
  const curIdx = hits.indexOf(curId ?? "");
  const next = hits[(curIdx + d + hits.length) % hits.length];
  selectItem(next, true);
}

function rabRowMenu(id: string): MenuItem[] {
  return [
    cmdItem("rab.addItem"),
    cmdItem("rab.addSub"),
    cmdItem("rab.addBab"),
    { sep: true },
    { label: "Duplikat baris / kelompok", icon: Copy, run: () => (duplicateRows([id]).length ? toast("Duplikat disisipkan setelah baris aktif") : undefined) },
    { sep: true },
    cmdItem("rab.up"),
    cmdItem("rab.down"),
    cmdItem("rab.indent"),
    cmdItem("rab.outdent"),
    { sep: true },
    cmdItem("open:tool.ahsp"),
    cmdItem("open:tool.vol"),
    cmdItem("open:tool.props"),
    cmdItem("open:tool.note"),
    { sep: true },
    { ...cmdItem("rab.delete"), danger: true },
  ];
}

export function RabDocument(_: { panelId: string }) {
  const p = useProject();
  const c = useComputed();
  // Baris grid + total resmi dari respons kanonis yang sama (L95): satu hitungan berversi,
  // ringkasan footer dipetakan dari respons barisnya — tidak ada dua mesin yang dibandingkan pengguna.
  const vresp = useVersionedRows(p);
  const ver: VersionedSummaryState = vresp.status === "ok" && p
    ? { status: "ok", mode: vresp.mode, modeLabel: vresp.modeLabel, summary: summaryFromComputeSuccess(p, vresp.response), response: vresp.response }
    : vresp.status === "ok"
      ? { status: "loading", mode: vresp.mode, modeLabel: vresp.modeLabel }
      : vresp;
  const vok = vresp.status === "ok";
  const cellVer = useMemo<Map<string, CellVerValue> | undefined>(
    () => (vresp.status === "ok" ? new Map(vresp.response.rows.map((r) => [r.id, { qty: r.qty, hsp: r.hsp, amount: r.amount }])) : undefined),
    [vresp],
  );
  const vtitle = vresp.modeLabel + (vresp.status === "ok"
    ? " — harga/jumlah per baris dari mesin berversi; markup proyek diterapkan sekali di rekap"
    : vresp.status === "loading" ? " — menghitung baris via mesin berversi…"
    : ` — ${vresp.message}`);
  const sel = useSel();
  const [col, setCol] = usePUi<string>("col", "name");
  const [collapsed] = usePUi<Record<string, true>>("collapsed", EMPTY);
  const [filter, setFilter] = usePUi("rab.filter", "");
  const [qfilter, setQfilter] = usePUi("rab.qfilter", "all");
  const [order, setOrder] = useUi<string[]>("rab.order", RAB_DEFAULT_ORDER);
  const [hidden, setHidden] = useUi<Record<string, true>>("rab.hidden", EMPTY as Record<string, true>);
  const [widths, setWidths] = useUi<Record<string, number>>("rab.widths", EMPTY);
  const [density, setDensity] = useUi<keyof typeof DENSITY>("rab.density", "standard");
  const [zoom, setZoom] = useUi<number>("rab.zoom", 1);
  const [formulaBar, setFormulaBar] = useUi<boolean>("rab.formulabar", true);
  const [edit] = usePUi<EditDraft | null>("edit", null);
  const [reveal, setReveal] = usePUi<{ id: string; n: number; done?: boolean } | null>("reveal", null);
  const [gsel, setGsel] = usePUi<GridSel | null>("gsel", null);
  const scrollRef = usePersistScroll(`rab:${p?.id ?? "-"}`);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(600);
  const [viewportW, setViewportW] = useState(0);

  const D = DENSITY[density];
  const rowH = D.h;
  const headH = 25;

  const cols = useMemo(() => order.map((k) => COL_MAP.get(k)).filter((x): x is ColDef => !!x && !hidden[x.k]), [order, hidden]);
  const colKeys = useMemo(() => cols.map((c2) => c2.k), [cols]);
  const colIndex = useMemo(() => new Map(colKeys.map((k, i) => [k, i])), [colKeys]);
  const effWidths = useCallback(
    (w: Record<string, number>) => {
      const ws = cols.map((c2) => w[c2.k] ?? c2.w);
      if (w.name === undefined && viewportW > 0) {
        const sum = ws.reduce((a, b) => a + b, 0);
        const avail = Math.floor(viewportW / (zoom || 1)) - 1;
        let slack = avail - sum;
        if (slack > 0) {
          const ni = cols.findIndex((c2) => c2.k === "name");
          if (ni >= 0) {
            const first = Math.min(slack, Math.max(0, 720 - ws[ni]));
            ws[ni] += first;
            slack -= first;
            // Pada layar lebar (>=1440px), bagi sisa ruang secara seimbang agar kolom angka tetap proporsional.
            if (slack > 0) {
              const weights: [string, number][] = [["name", 0.56], ["total", 0.14], ["price", 0.14], ["vol", 0.08], ["ahsp", 0.04], ["bobot", 0.04]];
              let given = 0;
              for (const [key, wt] of weights) {
                if (w[key] !== undefined) continue;
                const idx = cols.findIndex((c2) => c2.k === key);
                if (idx < 0) continue;
                const add = Math.floor(slack * wt);
                ws[idx] += add;
                given += add;
              }
              ws[ni] += slack - given;
            }
          }
        } else if (slack < 0) {
          // Pada panel sempit (mis. preset BIM 61/39 atau belah dua dokumen), susutkan kolom yang belum diubah manual secara proporsional.
          const mins: Record<string, number> = { name: 174, total: 122, price: 120, vol: 84, ahsp: 78, bobot: 50, no: 42, unit: 36 };
          const room = cols.map((c2, i) => (w[c2.k] === undefined ? Math.max(0, ws[i] - (mins[c2.k] ?? Math.min(ws[i], 56))) : 0));
          const totalRoom = room.reduce((a, b) => a + b, 0);
          if (totalRoom > 0) {
            const need = Math.min(-slack, totalRoom);
            let taken = 0;
            for (let i = 0; i < cols.length; i++) {
              if (!room[i]) continue;
              const cut = Math.min(room[i], Math.floor((need * room[i]) / totalRoom));
              ws[i] -= cut;
              taken += cut;
            }
            let rem = need - taken;
            for (let i = 0; i < cols.length && rem > 0; i++) {
              if (w[cols[i].k] !== undefined) continue;
              const can = Math.max(0, ws[i] - (mins[cols[i].k] ?? Math.min(ws[i], 56)));
              const cut = Math.min(can, rem);
              ws[i] -= cut;
              rem -= cut;
            }
          }
        }
      }
      return ws;
    },
    [cols, viewportW, zoom],
  );
  const rowVars = useCallback(
    (w: Record<string, number>) => {
      const ws = effWidths(w);
      const stick: Record<string, string> = {};
      let acc = 0;
      for (let i = 0; i < cols.length; i++) {
        const c2 = cols[i];
        if (c2.k === "no" || c2.k === "name") stick[`--stick-${c2.k}`] = `${acc}px`;
        acc += ws[i];
      }
      return { "--rab-cols": ws.map((x) => `${x}px`).join(" "), "--w-no": `${ws[0] ?? 58}px`, "--rab-w": `${ws.reduce((a, b) => a + b, 0)}px`, "--rowH": `${rowH}px`, ...stick } as Record<string, string>;
    },
    [cols, effWidths, rowH],
  );

  const issueCount = c ? c.rows.filter((r) => r.type === "item" && r.issues.some((i) => i.sev !== "info")).length : 0;
  const nNote = p ? Object.keys(p.notes).length : 0;

  const visible = useMemo(() => {
    if (!c || !p) return [] as Row[];
    const q = filter.trim().toLowerCase();
    const quick = qfilter;
    const passQuick = (r: Row) => {
      if (r.type !== "item") return quick === "all";
      switch (quick) {
        case "vol0":
          return !(r.volume > 0);
        case "price0":
          return !(r.price > 0);
        case "noas":
          return !r.ahsp;
        case "dl":
          return !r.ahsp && r.price > 0;
        case "iss":
          return r.issues.some((i) => i.sev !== "info");
        case "note":
          return !!p.notes[r.id];
        default:
          return true;
      }
    };
    if (q || quick !== "all") {
      const keep = new Set<string>();
      c.rows.forEach((r) => {
        if (!passQuick(r)) return;
        if (q && !r.name.toLowerCase().includes(q) && !r.ahsp.toLowerCase().includes(q) && !(r.item.code ?? "").toLowerCase().includes(q) && r.id.toLowerCase() !== q) return;
        keep.add(r.id);
        let par = r.parent;
        while (par && !keep.has(par)) {
          keep.add(par);
          par = c.byId.get(par)?.parent ?? null;
        }
      });
      return c.rows.filter((r) => keep.has(r.id));
    }
    const out: Row[] = [];
    let hide = Infinity;
    for (const r of c.rows) {
      if (r.level > hide) continue;
      hide = Infinity;
      out.push(r);
      if (r.type === "group" && collapsed[r.id]) hide = r.level;
    }
    return out;
  }, [c, collapsed, filter, qfilter, p]);

  const visIds = useMemo(() => visible.map((r) => r.id), [visible]);
  const visIndex = useMemo(() => new Map(visIds.map((id, i) => [id, i])), [visIds]);
  useEffect(() => setVisibleRows(visIds), [visIds]);

  const activeCell = useMemo<{ id: string; col: string } | null>(
    () => (gsel?.active?.id === sel ? gsel.active : sel ? { id: sel, col } : gsel?.active ?? null),
    [gsel, sel, col],
  );
  const intervals = useMemo(() => {
    const map = new Map<number, [number, number][]>();
    if (!gsel) return map;
    for (const box of gsel.boxes) {
      const ri0 = visIndex.get(box.a.id);
      const ri1 = visIndex.get(box.b.id);
      const ci0 = colIndex.get(box.a.col);
      const ci1 = colIndex.get(box.b.col);
      if (ri0 === undefined || ri1 === undefined || ci0 === undefined || ci1 === undefined) continue;
      const [r0, r1] = ri0 <= ri1 ? [ri0, ri1] : [ri1, ri0];
      const [c0, c1] = ci0 <= ci1 ? [ci0, ci1] : [ci1, ci0];
      for (let r = r0; r <= r1; r++) {
        const arr = map.get(r) ?? [];
        arr.push([c0, c1]);
        map.set(r, arr);
      }
    }
    return map;
  }, [gsel, visIndex, colIndex]);

  const focusCell = (id: string, colKey: string, e?: RPE) => {
    const single = { a: { id, col: colKey }, b: { id, col: colKey } };
    if (e?.shiftKey && gsel) {
      const boxes = [...gsel.boxes];
      const last = boxes[boxes.length - 1];
      boxes[boxes.length - 1] = { ...last, b: { id, col: colKey } };
      setGsel({ boxes, active: { id, col: colKey } });
    } else if (e?.ctrlKey || e?.metaKey) {
      if (gsel) setGsel({ boxes: [...gsel.boxes, single], active: { id, col: colKey } });
      else setGsel({ boxes: [single], active: { id, col: colKey } });
    } else {
      setGsel({ boxes: [single], active: { id, col: colKey } });
    }
    if (getSel() !== id) selectItem(id);
    if (col !== colKey) {
      setCol(colKey);
      // Panel detail kontekstual mengikuti kolom aktif (hanya jika tabnya sudah terbuka & tab aktif tidak dikunci).
      if (!e?.shiftKey && !e?.ctrlKey && !e?.metaKey) {
        const target =
          colKey === "vol" || colKey === "vsource" ? "tool.vol"
          : colKey === "ahsp" || colKey === "price" || colKey === "psource" ? "tool.ahsp"
          : colKey === "note" ? "tool.note"
          : colKey === "status" ? "tool.valid"
          : null;
        if (target) revealOpenTab(target, isLocked);
      }
    }
  };

  const pendingScroll = useRef(false);
  const moveSel = (d: number) => {
    if (!visible.length) return;
    const i = visIndex.get(activeCell?.id ?? "") ?? -1;
    const n = visible[Math.max(0, Math.min(visible.length - 1, i < 0 ? 0 : i + d))];
    if (n) {
      pendingScroll.current = true;
      selectItem(n.id);
      const cc = col ?? "name";
      setGsel({ boxes: [{ a: { id: n.id, col: cc }, b: { id: n.id, col: cc } }], active: { id: n.id, col: cc } });
    }
  };
  const ensureColVisible = (colKey: string) => {
    const el = scrollRef.current;
    if (!el || colKey === "no" || colKey === "name") return;
    const ci = colIndex.get(colKey);
    if (ci === undefined) return;
    const ws = effWidths(widths);
    let left = 0;
    let sticky = 0;
    for (let i = 0; i < cols.length; i++) {
      if (i < ci) left += ws[i];
      if (cols[i].k === "no" || cols[i].k === "name") sticky += ws[i];
    }
    const cw = ws[ci];
    const z = zoom || 1;
    const sl = el.scrollLeft / z;
    const vw = el.clientWidth / z;
    if (left < sl + sticky) el.scrollLeft = Math.max(0, (left - sticky) * z);
    else if (left + cw > sl + vw) el.scrollLeft = Math.max(0, (left + cw - vw) * z);
  };
  const moveCol = (d: number) => {
    const keys = colKeys.length ? colKeys : ["no", "name", "ahsp", "unit", "vol", "price", "total", "bobot"];
    const i = keys.indexOf(col);
    const nc = keys[Math.max(0, Math.min(keys.length - 1, i + d))];
    setCol(nc);
    if (activeCell) setGsel({ boxes: [{ a: { id: activeCell.id, col: nc }, b: { id: activeCell.id, col: nc } }], active: { id: activeCell.id, col: nc } });
    ensureColVisible(nc);
  };
  // lompatan Ctrl+Arrow ke batas area data
  const jumpBoundary = (d: 1 | -1) => {
    if (!visible.length || !activeCell) return;
    const i = visIndex.get(activeCell.id) ?? 0;
    const colKey = activeCell.col;
    const has = (r: Row) => {
      if (colKey === "name" || colKey === "code" || colKey === "unit" || colKey === "ahsp") return !!(r as unknown as Record<string, unknown>)[colKey === "name" ? "name" : colKey];
      return true;
    };
    let j = i;
    if (has(visible[i])) {
      while (j + d >= 0 && j + d < visible.length && has(visible[j + d])) j += d;
    } else {
      while (j + d >= 0 && j + d < visible.length && !has(visible[j + d])) j += d;
    }
    const t = visible[Math.max(0, Math.min(visible.length - 1, j))];
    if (t) {
      pendingScroll.current = true;
      selectItem(t.id);
      setGsel({ boxes: [{ a: { id: t.id, col: colKey }, b: { id: t.id, col: colKey } }], active: { id: t.id, col: colKey } });
    }
  };
  useEffect(() => {
    rabApi.moveSel = moveSel;
    rabApi.moveCol = moveCol;
    rabApi.focus = () => scrollRef.current?.focus({ preventScroll: true });
  });

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onS = () => setScrollTop(el.scrollTop);
    onS();
    el.addEventListener("scroll", onS, { passive: true });
    const ro = new ResizeObserver(() => {
      setViewportH(el.clientHeight);
      setViewportW(el.clientWidth);
      setScrollTop(el.scrollTop);
    });
    ro.observe(el);
    setViewportH(el.clientHeight);
    setViewportW(el.clientWidth);
    return () => {
      el.removeEventListener("scroll", onS);
      ro.disconnect();
    };
  }, [scrollRef, visible.length]);

  useLayoutEffect(() => {
    if (!pendingScroll.current) return;
    pendingScroll.current = false;
    const el = scrollRef.current;
    const r = activeCell ? visIndex.get(activeCell.id) : undefined;
    if (!el || r === undefined) return;
    const rowTop = headH + r * rowH;
    const rowBot = rowTop + rowH;
    if (r * rowH < el.scrollTop) el.scrollTop = r * rowH;
    else if (rowBot > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, rowBot - el.clientHeight);
  }, [activeCell, visIndex, scrollRef, rowH]);

  useLayoutEffect(() => {
    if (!reveal || reveal.done || !c) return;
    const el = scrollRef.current;
    if (!el) return;
    const r = visIndex.get(reveal.id);
    if (r === undefined) {
      if ((filter || qfilter !== "all") && c.byId.has(reveal.id)) {
        setFilter("");
        setQfilter("all");
      } else if (!c.byId.has(reveal.id)) setReveal({ ...reveal, done: true });
      return;
    }
    const rowBot = headH + (r + 1) * rowH;
    if (r * rowH < el.scrollTop || rowBot > el.scrollTop + el.clientHeight) {
      el.scrollTop = Math.max(0, r * rowH - (el.clientHeight - headH) / 2 + rowH / 2);
    }
    setReveal({ ...reveal, done: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, visible, c, filter, qfilter, scrollRef, rowH]);

  // ---------- operasi seleksi massal ----------
  const editableCells = (pred: (r: Row, colKey: string) => boolean) => {
    const hits: { r: Row; colKey: string }[] = [];
    if (!gsel || !c) return hits;
    for (const box of gsel.boxes) {
      const ri0 = visIndex.get(box.a.id);
      const ri1 = visIndex.get(box.b.id);
      const ci0 = colIndex.get(box.a.col);
      const ci1 = colIndex.get(box.b.col);
      if (ri0 === undefined || ri1 === undefined || ci0 === undefined || ci1 === undefined) continue;
      const [r0, r1] = ri0 <= ri1 ? [ri0, ri1] : [ri1, ri0];
      const [c0, c1] = ci0 <= ci1 ? [ci0, ci1] : [ci1, ci0];
      for (let i = r0; i <= r1; i++) {
        const r = visible[i];
        for (let j = c0; j <= c1; j++) {
          const colKey = colKeys[j];
          if (!EDITABLE_COLS.has(colKey)) continue;
          if (pred(r, colKey)) hits.push({ r, colKey });
        }
      }
    }
    return hits;
  };
  const clearSelection = () => {
    let locked = 0;
    const hits = editableCells((r, colKey) => {
      if (r.type === "group" && colKey !== "name") return false;
      if (colKey === "vol" && r.item.vol?.length) return (locked++, false);
      if (colKey === "price" && r.ahsp) return (locked++, false);
      return true;
    });
    if (!hits.length) return toast(locked ? `${locked} sel terkunci (volume dari rincian / harga dari AHSP) dilewati` : "Tidak ada sel yang dapat dikosongkan");
    const byId = new Map<string, Row>();
    hits.forEach((h) => byId.set(h.r.id, h.r));
    mutate(`Kosongkan ${hits.length} sel`, (pp) => ({
      ...pp,
      items: pp.items.map((it) => {
        if (!byId.has(it.id)) return it;
        const out = { ...it };
        for (const h of hits) {
          if (h.r.id !== it.id) continue;
          if (out.type === "group" && h.colKey !== "name") continue;
          switch (h.colKey) {
            case "name": out.name = ""; break;
            case "unit": out.unit = ""; break;
            case "code": delete out.code; break;
            case "loc": delete out.loc; break;
            case "cat": delete out.cat; break;
            case "ahsp": delete out.ahsp; break;
            case "vol": out.qty = 0; delete out.qtyExpr; break;
            case "price": delete out.price; delete out.priceExpr; break;
          }
        }
        return out;
      }),
    }));
    toast(`${hits.length} sel dikosongkan${locked ? ` · ${locked} terkunci dilewati` : ""} — Ctrl+Z untuk mengurungkan`);
  };
  const fillDown = () => {
    if (!gsel || !c || !p) return;
    const hits: { id: string; colKey: string; value: string }[] = [];
    for (const box of gsel.boxes) {
      const ri0 = visIndex.get(box.a.id);
      const ri1 = visIndex.get(box.b.id);
      const ci0 = colIndex.get(box.a.col);
      const ci1 = colIndex.get(box.b.col);
      if (ri0 === undefined || ri1 === undefined || ci0 === undefined || ci1 === undefined) continue;
      const [r0, r1] = ri0 <= ri1 ? [ri0, ri1] : [ri1, ri0];
      const [c0, c1] = ci0 <= ci1 ? [ci0, ci1] : [ci1, ci0];
      for (let j = c0; j <= c1; j++) {
        const colKey = colKeys[j];
        if (!EDITABLE_COLS.has(colKey)) continue;
        const value = cellRaw(visible[r0], colKey, p);
        for (let i = r0 + 1; i <= r1; i++) {
          if (visible[i].type === "group" && colKey !== "name") continue;
          hits.push({ id: visible[i].id, colKey, value });
        }
      }
    }
    if (!hits.length) return;
    mutate(`Isi ke bawah (${hits.length} sel)`, (pp) => ({
      ...pp,
      items: pp.items.map((it) => {
        const my = hits.filter((h) => h.id === it.id);
        if (!my.length) return it;
        const out = { ...it };
        for (const h of my) {
          if (out.type === "group" && h.colKey !== "name") continue;
          if (h.colKey === "vol") {
            if (out.vol?.length) continue;
            const trimmed = h.value.trim();
            const v = parseNumeric(trimmed);
            out.qty = trimmed && v.ok ? (v.value as number) : 0;
            if (trimmed.startsWith("=") && v.ok) out.qtyExpr = trimmed;
            else delete out.qtyExpr;
          } else if (h.colKey === "price") {
            if (out.ahsp) continue;
            const trimmed = h.value.trim();
            if (!trimmed) {
              delete out.price;
              delete out.priceExpr;
            } else {
              const v = parseNumeric(trimmed);
              if (v.ok) {
                out.price = v.value as number;
                if (trimmed.startsWith("=")) out.priceExpr = trimmed;
                else delete out.priceExpr;
              }
            }
          } else if (h.colKey === "name") out.name = h.value;
          else if (h.colKey === "unit") out.unit = h.value;
          else if (h.colKey === "ahsp") out.ahsp = h.value ? h.value.toUpperCase() : undefined;
          else if (h.colKey === "code") out.code = h.value || undefined;
          else if (h.colKey === "loc") out.loc = h.value || undefined;
          else if (h.colKey === "cat") out.cat = h.value || undefined;
        }
        return out;
      }),
    }));
    toast(`${hits.length} sel diisi dari baris pertama — Ctrl+Z untuk mengurungkan`);
  };
  const copySelection = (cut: boolean) => {
    if (!c || !p) return;
    const t = selToTSV(visible, visIndex, gsel ?? { boxes: activeCell ? [{ a: activeCell, b: activeCell }] : [], active: activeCell! }, p, colKeys, cellVer);
    if (!t) return;
    try {
      navigator.clipboard?.writeText(t);
    } catch {
      /* clipboard mungkin diblokir */
    }
    if (cut) clearSelection();
    else toast(`${t.split("\n").length} baris disalin`);
  };
  const doPaste = (text: string) => {
    const a = analyzePaste(text);
    if (!a.rows.length || a.rows.every((r) => r.status === "empty")) {
      toast("Tidak ada data yang dapat ditempel");
      return;
    }
    // Kontrak N1: tempel dari Excel selalu lewat pratinjau; batal = nol perubahan.
    appStore.set({ paste: a });
  };
  useEffect(() => {
    gridHooks.fillDown = fillDown;
    return () => {
      gridHooks.fillDown = undefined;
    };
  });
  const onPaste = (e: React.ClipboardEvent) => {
    if (getEdit()) return;
    const text = e.clipboardData.getData("text/plain");
    if (!text.trim()) return;
    e.preventDefault();
    const acc = activeCell;
    const one = text.trim();
    if (acc?.col === "ahsp" && !/[\t\n]/.test(one)) {
      startEdit(acc.id, "ahsp", one.toUpperCase());
      commitEdit();
      return;
    }
    doPaste(text);
  };

  if (!p || !c) return null;
  const sum = ver.status === "ok" ? ver.summary : null;
  const verMsg = ver.status === "rejected" || ver.status === "unavailable" || ver.status === "error" ? ver.message : "";
  const bulatInfo = !!sum && sum.bulat !== sum.totalAkhir;
  const visibleItemCount = visible.filter((r) => r.type === "item").length;

  const startColResize = (e: RPE, k: string) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const ci = colIndex.get(k);
    const w0 = ci !== undefined ? effWidths(widths)[ci] : (widths[k] ?? COL_MAP.get(k)?.w ?? 100);
    let w = w0;
    const wrap = wrapRef.current;
    document.body.classList.add("is-resizing-x");
    const move = (ev: PointerEvent) => {
      w = Math.max(36, Math.min(900, Math.round(w0 + (ev.clientX - x0) / (zoom || 1))));
      if (wrap) {
        for (const [n, v] of Object.entries(rowVars({ ...widths, [k]: w }))) wrap.style.setProperty(n, v);
      }
    };
    const done = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      document.body.classList.remove("is-resizing-x");
      if (commit) setWidths({ ...widths, [k]: w });
      else if (wrap) {
        for (const [n, v] of Object.entries(rowVars(widths))) wrap.style.setProperty(n, v);
      }
    };
    const up = () => done(true);
    const cancel = () => done(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        done(false);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };
  const autoFit = (k: string) => {
    const sample = visible.slice(0, 400);
    let max = 8;
    for (const r of sample) {
      const len = cellRaw(r, k, p).length + 2;
      if (len > max) max = len;
    }
    const w = Math.ceil(max * 7) + 24;
    const cap = k === "name" ? 560 : 220;
    setWidths({ ...widths, [k]: Math.max(COL_MAP.get(k)?.w ?? 44, Math.min(cap, w)) });
  };
  const moveColOrder = (k: string, d: -1 | 1) => {
    const arr = [...order];
    const i = arr.indexOf(k);
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setOrder(arr);
  };
  const isColShown = (k: string) => order.includes(k) && !hidden[k];
  const toggleCol = (k: string) => {
    const h = { ...hidden };
    if (isColShown(k)) {
      if (cols.length <= 1) return toast("Minimal satu kolom harus tetap tampil");
      h[k] = true;
      setHidden(h);
    } else {
      delete h[k];
      setHidden(h);
      if (!order.includes(k)) {
        const canon = ALL_COLS.findIndex((c2) => c2.k === k);
        const next = [...order];
        const ins = next.findIndex((ok) => ALL_COLS.findIndex((c2) => c2.k === ok) > canon);
        if (ins < 0) next.push(k);
        else next.splice(ins, 0, k);
        setOrder(next);
      }
    }
  };
  const columnMenu = (): MenuItem[] => [
    { head: "Kolom bawaan" },
    ...ALL_COLS.filter((c2) => c2.def).map((c2) => ({ label: c2.t, checked: isColShown(c2.k), run: () => toggleCol(c2.k) })),
    { sep: true },
    { head: "Kolom opsional" },
    ...ALL_COLS.filter((c2) => !c2.def).map((c2) => ({ label: c2.t, checked: isColShown(c2.k), run: () => toggleCol(c2.k) })),
    { sep: true },
    { label: "Kembalikan kolom bawaan", run: () => { setOrder(RAB_DEFAULT_ORDER); setHidden({}); setWidths({}); } },
  ];
  const headerMenu = (k: string, pos: { x: number; y: number }): MenuItem[] => [
    { label: isColShown(k) ? "Sembunyikan kolom" : "Tampilkan kolom", run: () => toggleCol(k) },
    { label: "Lebar otomatis", run: () => autoFit(k) },
    { sep: true },
    { label: "Geser ke kiri", run: () => moveColOrder(k, -1) },
    { label: "Geser ke kanan", run: () => moveColOrder(k, 1) },
    { sep: true },
    { label: "Atur kolom…", icon: Columns3, run: () => (appStore.set({ menu: { x: pos.x, y: pos.y, items: columnMenu() } }), undefined) },
  ];

  // virtualisasi
  const vStart = Math.max(0, Math.floor(scrollTop / rowH) - 8);
  const vEnd = Math.min(visible.length, Math.ceil((scrollTop + viewportH) / rowH) + 8);
  const rowsToRender = visible.slice(vStart, vEnd);
  const totalPad = visible.length * rowH;

  const gselActiveBox = gsel?.boxes[gsel.boxes.length - 1];
  const fillGeom = (() => {
    if (!gselActiveBox || !c || edit || !visible.length) return null;
    const ci1 = Math.max(colIndex.get(gselActiveBox.a.col) ?? 0, colIndex.get(gselActiveBox.b.col) ?? 0);
    if (!EDITABLE_COLS.has(colKeys[ci1] ?? "")) return null;
    const ws = effWidths(widths);
    let right = 0;
    for (let i = 0; i <= ci1; i++) right += ws[i] ?? 0;
    const ri = Math.max(visIndex.get(gselActiveBox.a.id) ?? 0, visIndex.get(gselActiveBox.b.id) ?? 0);
    return { left: right - 4, top: Math.min(ri * rowH + rowH - 4, Math.max(0, totalPad - 4)) };
  })();

  const beginFill = (e: RPE) => {
    e.preventDefault();
    e.stopPropagation();
    const el = scrollRef.current;
    const startBox = gsel?.boxes[gsel.boxes.length - 1];
    if (!el || !startBox || !p) return;
    const srcFrom = Math.min(visIndex.get(startBox.a.id) ?? 0, visIndex.get(startBox.b.id) ?? 0);
    const srcTo = Math.max(visIndex.get(startBox.a.id) ?? 0, visIndex.get(startBox.b.id) ?? 0);
    const ciA = colIndex.get(startBox.a.col) ?? -1;
    const ciB = colIndex.get(startBox.b.col) ?? -1;
    if (ciA < 0 || ciB < 0) return;
    const targetCols = colKeys.slice(Math.min(ciA, ciB), Math.max(ciA, ciB) + 1).filter((ck) => EDITABLE_COLS.has(ck));
    if (!targetCols.length) return;
    let lastRow = srcTo;
    const boxes0 = gsel?.boxes ?? [];
    const active0 = gsel!.active;
    const z = zoom || 1;
    document.body.classList.add("is-resizing-y");
    const move = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const yInBody = (ev.clientY - rect.top) / z + el.scrollTop / z - headH;
      const ri = Math.max(srcTo, Math.min(visible.length - 1, Math.floor(yInBody / rowH)));
      lastRow = ri;
      const boxes = [...boxes0.slice(0, -1), { ...startBox, b: { ...startBox.b, id: visible[ri]?.id ?? startBox.b.id } }];
      setGsel({ boxes, active: active0 });
    };
    const finish = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onEsc, true);
      document.body.classList.remove("is-resizing-y");
      if (!commit) {
        setGsel({ boxes: boxes0, active: active0 });
        return;
      }
      const targetEnd = lastRow;
      if (targetEnd <= srcTo) return;
      const srcRows = visible.slice(srcFrom, srcTo + 1);
      const patches = new Map<string, Record<string, unknown>>();
      for (let i = srcTo + 1; i <= Math.min(targetEnd, visible.length - 1); i++) {
        const src = srcRows[(i - srcFrom) % srcRows.length];
        const dst = visible[i];
        const patch: Record<string, unknown> = {};
        let changed = false;
        for (const colKey of targetCols) {
          if (dst.type === "group" && colKey !== "name") continue;
          const value = cellRaw(src, colKey, p);
          switch (colKey) {
            case "name": patch.name = value; changed = true; break;
            case "unit": patch.unit = value; changed = true; break;
            case "code": patch.code = value || undefined; changed = true; break;
            case "loc": patch.loc = value || undefined; changed = true; break;
            case "cat": patch.cat = value || undefined; changed = true; break;
            case "ahsp": patch.ahsp = value ? value.toUpperCase() : undefined; changed = true; break;
            case "vol": {
              if (dst.item.vol?.length) continue;
              const trimmed = value.trim();
              const v = parseNumeric(trimmed);
              patch.qty = trimmed && v.ok ? (v.value as number) : 0;
              patch.qtyExpr = trimmed.startsWith("=") && v.ok ? trimmed : undefined;
              changed = true;
              break;
            }
            case "price": {
              if (dst.ahsp) continue;
              const trimmed = value.trim();
              if (!trimmed) {
                patch.price = undefined;
                patch.priceExpr = undefined;
                changed = true;
              } else {
                const v = parseNumeric(trimmed);
                if (v.ok) {
                  patch.price = v.value as number;
                  patch.priceExpr = trimmed.startsWith("=") ? trimmed : undefined;
                  changed = true;
                }
              }
              break;
            }
          }
        }
        if (changed) patches.set(dst.id, patch);
      }
      if (patches.size) {
        mutate(`Isi ke bawah (${patches.size} baris)`, (pp) => ({ ...pp, items: pp.items.map((it) => (patches.has(it.id) ? { ...it, ...patches.get(it.id) } : it)) }));
        toast(`${patches.size} baris diisi (${targetCols.length} kolom) — Ctrl+Z untuk mengurungkan`);
      }
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        finish(false);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", onEsc, true);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (getEdit() || e.altKey || e.defaultPrevented) return;
    const k = e.key;
    const meta = e.ctrlKey || e.metaKey;
    if (meta && k.toLowerCase() === "c") return void (e.preventDefault(), copySelection(false));
    if (meta && k.toLowerCase() === "x") return void (e.preventDefault(), copySelection(true));
    if (meta && k.toLowerCase() === "d") return void (e.preventDefault(), fillDown());
    if (meta && k.toLowerCase() === "g") {
      e.preventDefault();
      const cur = activeCell?.id ?? sel;
      if (cur) {
        pendingScroll.current = true;
        selectItem(cur, true);
      }
      return;
    }
    if (meta && k === "Enter") {
      e.preventDefault();
      const multi = gsel?.boxes.some((b) => b.a.id !== b.b.id);
      if (multi) fillDown();
      else addAndEdit("item");
      return;
    }
    if ((e.shiftKey && k === "F10") || k === "ContextMenu") {
      if (activeCell) {
        e.preventDefault();
        const el = scrollRef.current?.querySelector<HTMLElement>(`[data-row="${activeCell.id}"] [data-col="${activeCell.col}"]`);
        const rect = el?.getBoundingClientRect();
        openMenu({ x: rect ? rect.left + 8 : 240, y: rect ? rect.bottom + 2 : 200 }, rabRowMenu(activeCell.id));
      }
      return;
    }
    if (k === "F3" && filter.trim()) {
      e.preventDefault();
      stepMatch(e.shiftKey ? -1 : 1, filter, c, visible, sel);
      return;
    }
    if (k === "Delete") return void (e.preventDefault(), clearSelection());
    if (k === "Insert") return void (e.preventDefault(), addAndEdit("item"));
    if (k === "F2") {
      e.preventDefault();
      if (activeCell) startEdit(activeCell.id, activeCell.col);
      return;
    }
    if (k === "Enter") {
      e.preventDefault();
      if (activeCell) startEdit(activeCell.id, activeCell.col);
      return;
    }
    if (k.startsWith("Arrow")) {
      if (e.shiftKey && activeCell) {
        e.preventDefault();
        if (!gsel) return;
        const boxes = [...gsel.boxes];
        const last = { ...boxes[boxes.length - 1] };
        if (k === "ArrowDown" || k === "ArrowUp") {
          const d = k === "ArrowDown" ? 1 : -1;
          const i = (visIndex.get(last.b.id) ?? 0) + d;
          const t = visible[Math.max(0, Math.min(visible.length - 1, i))];
          if (t) {
            last.b = { ...last.b, id: t.id };
            const el = scrollRef.current;
            const ri = Math.max(0, Math.min(visible.length - 1, i));
            if (el) {
              const rowBot = headH + (ri + 1) * rowH;
              if (ri * rowH < el.scrollTop) el.scrollTop = ri * rowH;
              else if (rowBot > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, rowBot - el.clientHeight);
            }
          }
        } else {
          const ci = Math.max(0, Math.min(colKeys.length - 1, (colIndex.get(last.b.col) ?? 0) + (k === "ArrowRight" ? 1 : -1)));
          last.b = { ...last.b, col: colKeys[ci] };
          ensureColVisible(colKeys[ci]);
        }
        boxes[boxes.length - 1] = last;
        setGsel({ boxes, active: activeCell });
        return;
      }
      e.preventDefault();
      if (meta && (k === "ArrowDown" || k === "ArrowUp")) return jumpBoundary(k === "ArrowDown" ? 1 : -1);
      if (meta && (k === "ArrowLeft" || k === "ArrowRight") && colKeys.length) {
        const nc = k === "ArrowLeft" ? colKeys[0] : colKeys[colKeys.length - 1];
        setCol(nc);
        if (activeCell) setGsel({ boxes: [{ a: { id: activeCell.id, col: nc }, b: { id: activeCell.id, col: nc } }], active: { id: activeCell.id, col: nc } });
        ensureColVisible(nc);
        return;
      }
      if (k === "ArrowDown" || k === "ArrowUp") moveSel(k === "ArrowDown" ? 1 : -1);
      else moveCol(k === "ArrowRight" ? 1 : -1);
      return;
    }
    if (k === "PageDown" || k === "PageUp") {
      e.preventDefault();
      moveSel((k === "PageDown" ? 1 : -1) * Math.max(1, Math.floor((viewportH - headH) / rowH) - 1));
      return;
    }
    if (k === "Home" || k === "End") {
      e.preventDefault();
      if (meta || !activeCell) {
        const t = k === "Home" ? visible[0] : visible[visible.length - 1];
        if (t && colKeys.length) {
          pendingScroll.current = true;
          selectItem(t.id);
          const cc = k === "Home" ? colKeys[0] : colKeys[colKeys.length - 1];
          setCol(cc);
          setGsel({ boxes: [{ a: { id: t.id, col: cc }, b: { id: t.id, col: cc } }], active: { id: t.id, col: cc } });
          ensureColVisible(cc);
        }
      } else if (colKeys.length) {
        const nc = k === "Home" ? colKeys[0] : colKeys[colKeys.length - 1];
        setCol(nc);
        setGsel({ boxes: [{ a: { id: activeCell.id, col: nc }, b: { id: activeCell.id, col: nc } }], active: { id: activeCell.id, col: nc } });
        ensureColVisible(nc);
      }
      return;
    }
    if (k === "Tab") {
      e.preventDefault();
      moveCol(e.shiftKey ? -1 : 1);
      return;
    }
    if (k === " " && sel) {
      const r2 = c.byId.get(sel);
      if (r2?.type === "group") {
        e.preventDefault();
        toggleCollapse(r2.id);
      }
      return;
    }
    if (k.length === 1 && !meta && activeCell && k !== " ") {
      if (startEdit(activeCell.id, activeCell.col, k)) e.preventDefault();
    }
  };

  const onPointerDownRow = (e: RPE) => {
    const el = e.target as HTMLElement;
    if (el.closest("input,select,textarea,button:not([data-tw]),.ahsp-pop,.cell-err")) return;
    const h = el.closest("[data-row]") as HTMLElement | null;
    if (!h || e.button !== 0) return;
    const id = h.dataset.row!;
    const cell = (el.closest("[data-col]") as HTMLElement | null)?.dataset.col ?? "name";
    // Kontrak Excel (N1 §5.6): klik sel lain di grid yang sama mengonfirmasi edit aktif;
    // jika rumus tidak valid, tetap tahan fokus di sel galat.
    const ed = getEdit();
    if (ed && (ed.id !== id || ed.col !== cell) && !commitEdit()) {
      e.preventDefault();
      (document.querySelector(".cell-ed") as HTMLElement | null)?.focus({ preventScroll: true });
      return;
    }
    if (el.closest("[data-tw]")) {
      toggleCollapse(id);
      return;
    }
    focusCell(id, cell, e);
    const move = (ev: PointerEvent) => {
      const t = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const rowEl = t?.closest?.("[data-row]") as HTMLElement | null;
      const colEl = t?.closest?.("[data-col]") as HTMLElement | null;
      if (!rowEl || !colEl) return;
      const id2 = rowEl.dataset.row!;
      const col2 = colEl.dataset.col!;
      const latest = getUi<GridSel | null>(pkey("gsel"), null); // baca store terkini
      const boxes = latest ? [...latest.boxes] : [{ a: { id, col: cell }, b: { id, col: cell } }];
      boxes[boxes.length - 1] = { ...boxes[boxes.length - 1], b: { id: id2, col: col2 } };
      setGsel({ boxes, active: { id: id2, col: col2 } });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(Math.max(0.75, Math.min(1.5, Math.round((zoom + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10)));
    }
  };

  return (
    <div className="rab" ref={wrapRef} style={rowVars(widths) as CSSProperties}>
      <div className="ptool">
        <label className="srch" title="Saring baris (Ctrl+F · Enter/F3 hasil berikutnya)">
          <Search />
          <input
            id="rab-filter"
            value={filter}
            placeholder="Cari uraian / AHSP / kode…"
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setFilter("");
                rabApi.focus();
              } else if ((e.key === "Enter" || e.key === "F3") && filter.trim()) {
                e.preventDefault();
                stepMatch(e.shiftKey ? -1 : 1, filter, c, visible, sel);
              }
            }}
          />
          {filter && (
            <button type="button" className="srch-x" aria-label="Hapus filter pencarian" title="Bersihkan (Esc)" onClick={() => { setFilter(""); rabApi.focus(); }}>
              <X />
            </button>
          )}
        </label>
        <select className="qfilter" data-qfilter aria-label="Filter cepat RAB" value={qfilter} title="Filter cepat" onChange={(e) => setQfilter(e.target.value)}>
          {QUICK_FILTER.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
        <span className="sep" />
        <button className="tbtn" onClick={() => setAllCollapsed(false)} aria-label="Buka semua bab" title="Buka semua bab">
          <ChevronsUpDown />
        </button>
        <button className="tbtn" onClick={() => setAllCollapsed(true)} aria-label="Lipat semua bab" title="Lipat semua bab">
          <ChevronsDownUp />
        </button>
        <button className="tbtn" onClick={() => { const el = scrollRef.current; const r = activeCell ? visIndex.get(activeCell.id) : undefined; if (el && r !== undefined) el.scrollTop = Math.max(0, r * rowH - (el.clientHeight - headH) / 2); }} aria-label="Ke pekerjaan aktif" title="Kembali ke pekerjaan aktif (Ctrl+G)">
          <LocateFixed />
        </button>
        {filter && (
          <>
            <button className="tbtn" onClick={() => stepMatch(-1, filter, c, visible, sel)} aria-label="Hasil sebelumnya" title="Hasil sebelumnya (Shift+F3)">
              <ChevronUp />
            </button>
            <button className="tbtn" onClick={() => stepMatch(1, filter, c, visible, sel)} aria-label="Hasil berikutnya" title="Hasil berikutnya (F3)">
              <ChevronDown />
            </button>
          </>
        )}
        <span className="sep" />
        <button className="tbtn dup" data-act="add-item" onClick={() => addAndEdit("item")} aria-label="Tambah pekerjaan" title="Tambah pekerjaan (Insert)">
          <Plus />
          <span className="lbl">Pekerjaan</span>
        </button>
        <button className="tbtn dup" data-act="add-bab" onClick={() => addAndEdit("bab")} aria-label="Tambah bab" title="Tambah bab (Alt+B)">
          <Rows2 />
          <span className="lbl">Bab</span>
        </button>
        <span className="sep" />
        <button className={cls("tbtn", formulaBar && "on")} onClick={() => setFormulaBar(!formulaBar)} aria-label="Toggle formula bar" title="Tampilkan / sembunyikan formula bar">
          <LayoutTemplate />
        </button>
        <button className="tbtn" data-act="columns" onClick={(e) => openMenu(e, columnMenu())} aria-label="Atur kolom" title="Atur kolom yang tampil">
          <Columns3 />
          <span className="lbl">Kolom</span>
        </button>
        <button className="tbtn" onClick={() => setDensity(density === "compact" ? "standard" : density === "standard" ? "comfortable" : "compact")} aria-label={`Kepadatan baris ${density}`} title={`Kepadatan baris: ${density === "compact" ? "Rapat" : density === "standard" ? "Standar" : "Lega"} — klik untuk ganti`}>
          <Rows2 style={{ width: density === "compact" ? 12 : density === "standard" ? 14 : 17 }} />
        </button>
        <button className="tbtn" onClick={() => setZoom(Math.max(0.75, Math.round((zoom - 0.1) * 10) / 10))} aria-label="Perkecil" title="Perkecil (Ctrl+roda)">
          <ZoomOut />
        </button>
        <button className="zoomlbl" onClick={() => setZoom(1)} title="Kembalikan perbesaran ke 100%">{Math.round(zoom * 100)}%</button>
        <button className="tbtn" onClick={() => setZoom(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10))} aria-label="Perbesar" title="Perbesar (Ctrl+roda)">
          <ZoomIn />
        </button>
        <span className="grow" />
        {(filter || qfilter !== "all") && (
          <span className="chip warn">
            Filter · {visibleItemCount}/{c.nItems}
            <button onClick={() => { setFilter(""); setQfilter("all"); }}>
              hapus
            </button>
          </span>
        )}
        {issueCount > 0 && (
          <button
            className={cls("chip warn btn-chip", qfilter === "iss" && "on")}
            title={qfilter === "iss" ? "Tampilkan semua baris" : `Saring ${issueCount} pekerjaan bermasalah (klik kanan / klik untuk saring)`}
            onClick={() => setQfilter(qfilter === "iss" ? "all" : "iss")}
          >
            <TriangleAlert style={{ width: 11, height: 11 }} /> {issueCount} periksa
          </button>
        )}
        {nNote > 0 && (
          <button
            className={cls("chip btn-chip", qfilter === "note" && "on")}
            title={qfilter === "note" ? "Tampilkan semua baris" : "Saring pekerjaan yang memiliki catatan"}
            onClick={() => { setQfilter(qfilter === "note" ? "all" : "note"); openPanel("tool.note"); }}
          >
            {nNote} catatan
          </button>
        )}
        {edit && (
          <button className={cls("chip draft btn-chip", edit.error && "err")} onClick={() => (document.querySelector(".cell-ed") as HTMLElement | null)?.focus({ preventScroll: true })}>
            {edit.error ? "Galat sel" : "Draf sel"}
          </button>
        )}
      </div>
      <FormulaBar p={p} activeCell={activeCell} edit={edit} />
      <div
        className="rab-scroll"
        ref={scrollRef}
        tabIndex={0}
        style={{ zoom } as CSSProperties}
        onWheel={onWheel}
        onPointerDown={onPointerDownRow}
        onKeyDown={onKey}
        onCopy={(e) => {
          if (getEdit() || !c) return;
          const t = selToTSV(visible, visIndex, gsel ?? { boxes: activeCell ? [{ a: activeCell, b: activeCell }] : [], active: activeCell! }, p, colKeys, cellVer);
          e.clipboardData.setData("text/plain", t);
          e.preventDefault();
        }}
        onPaste={onPaste}
        onKeyDownCapture={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
            e.preventDefault();
            (document.getElementById("rab-filter") as HTMLInputElement | null)?.focus();
          }
        }}
        onDoubleClick={(e) => {
          const el = e.target as HTMLElement;
          const row = el.closest("[data-row]") as HTMLElement | null;
          const colEl = el.closest("[data-col]") as HTMLElement | null;
          if (row && colEl && !el.closest("[data-tw]")) startEdit(row.dataset.row!, colEl.dataset.col!);
        }}
        onContextMenu={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest("input,textarea,select")) return;
          e.preventDefault();
          const hh = el.closest(".hc") as HTMLElement | null;
          if (hh) {
            const k = hh.dataset.col!;
            openMenu(e, headerMenu(k, { x: e.clientX, y: e.clientY }));
            return;
          }
          const rh = el.closest("[data-row]") as HTMLElement | null;
          if (rh) rabRowMenu(rh.dataset.row!).length && openMenu(e, rabRowMenu(rh.dataset.row!));
        }}
      >
        <div className="rab-inner" role="treegrid" aria-label="Rencana Anggaran Biaya">
          <div className="rh" role="row">
            {cols.map((x) => (
              <div key={x.k} role="columnheader" data-col={x.k} className={cls("hc", x.num && "num", x.k === "no" && "sk0", x.k === "name" && "sk1")} title={x.tip}>
                {x.t}
                <span className="col-rz" onPointerDown={(e) => startColResize(e, x.k)} onDoubleClick={() => autoFit(x.k)} title="Seret untuk mengubah lebar · klik ganda = lebar otomatis" />
              </div>
            ))}
          </div>
          <div className="rab-pad" style={{ position: "relative", height: totalPad }}>
            {rowsToRender.map((r, i) => (
              <RowView
                key={r.id}
                r={r}
                ri={vStart + i}
                selCols={intervals.get(vStart + i)}
                activeCol={activeCell && activeCell.id === r.id ? colIndex.get(activeCell.col) ?? null : null}
                isActiveRow={activeCell?.id === r.id}
                colKeys={colKeys}
                cols={cols}
                edit={edit && edit.id === r.id ? edit : null}
                collapsed={!!collapsed[r.id]}
                total={vok && vresp.status === "ok" ? vresp.response.direct : c.total}
                notes={p.notes}
                vrow={vresp.status === "ok" ? (vresp.byId.get(r.id) ?? null) : null}
                vok={vok}
                vtitle={vtitle}
              />
            ))}
            {fillGeom && <div className="fill-handle" style={{ left: fillGeom.left, top: fillGeom.top }} onPointerDown={beginFill} title="Tarik untuk mengisi ke bawah (pola seleksi)" />}
          </div>
          {c.rows.length === 0 && (
            <div className="rab-empty">
              <h3>RAB masih kosong</h3>
              <p>Mulai dengan salah satu cara berikut. Model BIM tidak diperlukan.</p>
              <div className="acts">
                <button className="btn primary" data-act="first-bab" onClick={() => addAndEdit("bab")}>
                  <Rows2 /> Tambah Bab pertama
                </button>
                <button className="btn" data-act="first-item" onClick={() => addAndEdit("item")}>
                  <Plus /> Tambah Pekerjaan langsung
                </button>
                <button className="btn" data-act="template" onClick={() => mutate("Pakai struktur bab standar", (pp) => ({ ...pp, items: [...pp.items, ...TEMPLATE_BAB.slice().map((n) => ({ id: newItemId(), level: 0, type: "group" as const, name: n }))] }))}>
                  <LayoutTemplate /> Pakai struktur bab standar
                </button>
              </div>
              <p className="hint">
                Bisa juga menyalin baris dari Excel (Uraian | Satuan | Volume | Harga) lalu menekan <kbd>Ctrl</kbd>+<kbd>V</kbd>.
                <br />
                <kbd>Insert</kbd> pekerjaan · <kbd>Enter</kbd>/<kbd>F2</kbd> ubah sel · <kbd>=30*((0,6+0,5)/2)*1*1</kbd> pada kolom Volume · <kbd>Ctrl</kbd>+<kbd>Z</kbd> urungkan
              </p>
            </div>
          )}
          {c.rows.length > 0 && visible.length === 0 && <div className="rab-empty"><p>Tidak ada pekerjaan yang cocok dengan filter.</p></div>}
        </div>
      </div>
      <div className="rab-foot">
        <span>
          {c.nItems} pekerjaan · {visible.length} baris
        </span>
        {(() => {
          if (!gsel) return null;
          const seen = new Set<string>();
          let nNum = 0;
          let sumV = 0;
          let isMoney = false;
          let isVol = false;
          for (const box of gsel.boxes) {
            const ri0 = visIndex.get(box.a.id);
            const ri1 = visIndex.get(box.b.id);
            const ci0 = colIndex.get(box.a.col);
            const ci1 = colIndex.get(box.b.col);
            if (ri0 === undefined || ri1 === undefined || ci0 === undefined || ci1 === undefined) continue;
            for (let i = Math.min(ri0, ri1); i <= Math.max(ri0, ri1); i++) {
              const r = visible[i];
              if (!r || r.type !== "item") continue;
              for (let j = Math.min(ci0, ci1); j <= Math.max(ci0, ci1); j++) {
                const ck = colKeys[j];
                if (ck !== "vol" && ck !== "price" && ck !== "total") continue;
                const key = `${r.id}:${ck}`;
                if (seen.has(key)) continue;
                seen.add(key);
                const vr = cellVer?.get(r.id);
                if (ck === "vol") { sumV += vr ? vr.qty : r.volume; isVol = true; nNum++; }
                else if (ck === "price" && vr && (r.ahsp || r.item.price !== undefined)) { sumV += vr.hsp; isMoney = true; nNum++; }
                else if (ck === "total" && vr) { sumV += vr.amount; isMoney = true; nNum++; }
              }
            }
          }
          if (nNum < 2) return null;
          const label = isMoney && !isVol ? `Rp ${rp(sumV)}` : fmt(sumV, 2);
          return (
            <span className="sel-stat" data-sel-stat title={`Jumlah ${nNum} sel angka terpilih (hanya baris pekerjaan, tidak menghitung ulang subtotal bab)`}>
              Dipilih {nNum} · Σ <b>{label}</b>
            </span>
          );
        })()}
        <span className="grow" />
        {sum ? (
          <>
            <span className="sb" data-sb="engine" title={ver.modeLabel}>{ver.modeLabel}</span>
            <span className="opt3" title="Biaya langsung kanonis (dasar RAP) via mesin berversi">
              Biaya langsung <b>Rp {rp(sum.rap)}</b>
            </span>
            <span className="opt2" title="Jumlah sebelum pajak (A, markup proyek sekali)">
              Jumlah <b>Rp {rp(sum.a)}</b>
            </span>
            <span className="opt" title={`Dasar pengenaan pajak = A − NONPPN dari Item.source (${rp(sum.x)})`}>
              DPP <b>Rp {rp(sum.dpp)}</b>
            </span>
            <span className="opt">
              PPN {fmt(sum.ppnRate, 0)}% <b>Rp {rp(sum.pajak)}</b>
            </span>
            <span className="tot" title="Total akhir termasuk pajak (sebelum pembulatan proyek)">
              Total <b>Rp {rp(sum.totalAkhir)}</b>
            </span>
            {bulatInfo && (
              <span className="opt3" title="Total sesudah pembulatan proyek kanonis">
                dibulatkan <b>Rp {rp(sum.bulat)}</b>
              </span>
            )}
          </>
        ) : (
          <span className="opt err" data-total-unavailable title={ver.status === "loading" ? "Menghitung via invoke next_compute…" : verMsg}>
            {ver.status === "loading" ? "Menghitung…" : ver.modeLabel}
          </span>
        )}
      </div>
      <datalist id="unit-list">
        {UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
    </div>
  );
}
