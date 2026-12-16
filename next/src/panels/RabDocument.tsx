"use client";
// Dokumen RAB — treegrid profesional: virtualisasi, seleksi rentang (Shift/Ctrl/drag), fill handle,
// formula bar, pemilih AHSP, filter cepat, kepadatan baris, zoom, freeze No+Nama.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPE, type ReactNode } from "react";
import {
  ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, Columns3, Copy, LayoutTemplate, LocateFixed, Plus, Rows2, Search, Trash2, TriangleAlert, ZoomIn, ZoomOut,
} from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp } from "@/core/format";
import { usePersistScroll } from "@/core/store";
import { ALL_COLS, COL_MAP, EDITABLE_COLS, cellRaw, selToTSV, analyzePaste, type ColDef, type GridSel } from "./gridIO";
import { AHSP_MAP, TEMPLATE_BAB } from "@/data/master";
import type { Row } from "@/domain/compute";
import { ahspCalc, ohpPct, projectAhsp, summarize } from "@/domain/compute";
import { parseNumeric } from "@/domain/formula";
import { cmdItem } from "@/registry/commands";
import { appStore, openMenu, toast, type MenuItem } from "@/state/app";
import { duplicateRows, mutate, newItemId, useComputed, useProject } from "@/state/project";
import { getSel, getUi, pkey, selectItem, setUi, usePUi, useSel, useUi } from "@/state/ui";
import {
  addAndEdit, cancelEdit, commitEdit, getEdit, moveSelected, pasteRows, setAllCollapsed, setVisibleRows,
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
}
const RowView = memo(function RowView({ r, ri, selCols, activeCol, isActiveRow, colKeys, cols, edit, collapsed, total, notes }: RowProps) {
  const g = r.type === "group";
  const sev = r.issues.some((i) => i.sev === "error") ? "error" : r.issues.some((i) => i.sev === "warn") ? "warn" : null;
  const inSel = (ci: number) => !!selCols?.some(([a, b]) => ci >= a && ci <= b);
  const cell = (k: ColDef, ci: number, content: ReactNode, extra?: string, style?: CSSProperties) => (
    <div key={k.k} data-col={k.k} className={cls("rc", `c-${k.k}`, k.k === "no" && "sk0", k.k === "name" && "sk1", k.num && "num", extra, isActiveRow && activeCol === ci && "cur", inSel(ci) && "insel")} style={style}>
      {edit && edit.col === k.k ? <CellEditor draft={edit} col={k} list={k.k === "unit" ? "unit-list" : undefined} /> : content}
    </div>
  );
  return (
    <div className={cls("rr", "abs", g ? `g g${Math.min(r.level, 2)}` : "it", isActiveRow && "sel")} data-row={r.id} data-ri={ri} style={{ "--ri": ri } as CSSProperties}>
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
                  <span className={cls("iss", sev)} title={r.issues.map((i) => i.msg).join("\n")}>
                    <TriangleAlert />
                  </span>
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
                  {fmt(r.volume, 2)}
                </>
              ),
            );
          case "price":
            return cell(
              k,
              ci,
              g ? (
                ""
              ) : (
                <>
                  {!r.ahsp && r.price > 0 && <i className="tg" title="Harga langsung">L</i>}
                  {fmt(r.price, 2)}
                </>
              ),
            );
          case "total":
            return cell(k, ci, fmt(r.total, 2));
          case "bobot":
            return cell(k, ci, total > 0 ? fmt((r.total / total) * 100, 2) : "");
          case "vsource":
            return cell(k, ci, r.src === "bim" ? "Model BIM" : r.src === "rinci" ? "Rincian" : "Input");
          case "psource":
            return cell(k, ci, r.ahsp ? "AHSP" : r.price ? "Langsung" : "");
          case "status":
            return cell(k, ci, sev === "error" ? "✕" : sev === "warn" ? "!" : "✓", sev ? sev : "okstat");
          case "tax":
            return cell(k, ci, /NONPPN/.test(r.item.name) ? "NONPPN" : "PPN", /NONPPN/.test(r.item.name) ? "nonppn" : undefined);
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
  const p = useProject();
  const isAhsp = col.k === "ahsp";
  const pct = p ? ohpPct(p) : 15;
  const hits = useMemo(() => {
    if (!isAhsp) return [] as { code: string; name: string; unit: string; hsp: number }[];
    const q = draft.value.trim().toLowerCase();
    return projectAhsp(p).filter((a) => !q || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((a) => ({ code: a.code, name: a.name, unit: a.unit, hsp: ahspCalc(a.code, pct, p?.priceOv, p)?.total ?? 0 }));
  }, [isAhsp, draft.value, pct]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el.value.length > 1) el.select();
  }, []);
  useEffect(() => setHi(0), [draft.value]);
  useEffect(() => {
    popRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" });
  }, [hi]);
  const pick = (code: string) => {
    setUi(pkey("edit"), { ...draft, value: code });
    if (commitEdit()) {
      rabApi.moveSel(1);
      rabApi.focus();
    }
  };
  return (
    <>
      <input
        ref={ref}
        className={cls("cell-ed", col.num && "num")}
        value={draft.value}
        list={!isAhsp ? list : undefined}
        spellCheck={false}
        autoComplete="off"
        title="Enter = konfirmasi · Tab = konfirmasi & ke kanan · Esc = batal"
        onChange={(e) => setUi(pkey("edit"), { ...draft, value: e.target.value })}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (isAhsp && hits.length) {
            if (e.key === "ArrowDown") return void (e.preventDefault(), setHi(Math.min(hits.length - 1, hi + 1)));
            if (e.key === "ArrowUp") return void (e.preventDefault(), setHi(Math.max(0, hi - 1)));
            if (e.key === "Enter" && hits[hi]) {
              e.preventDefault();
              pick(hits[hi].code);
              return;
            }
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (commitEdit()) {
              rabApi.moveSel(1);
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
      {isAhsp && hits.length > 0 && (
        <div className="ahsp-pop" ref={popRef}>
          <div className="ahsp-pop-h">Analisa — ↑↓ pilih · Enter pakai · Esc batal</div>
          {hits.map((a, i) => (
            <button key={a.code} data-i={i} type="button" className={cls("ahsp-hit", i === hi && "on")} onMouseEnter={() => setHi(i)} onPointerDown={(e) => (e.preventDefault(), pick(a.code))}>
              <span className="code">{a.code}</span>
              <span className="nm">{a.name}</span>
              <span className="meta">
                {a.unit} · Rp {fmt(a.hsp, 0)}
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
  const [show] = useUi<boolean>("rab.formulabar", true);
  if (!show) return null;
  const row = activeCell && c ? c.byId.get(activeCell.id) : null;
  const raw = row && activeCell ? cellRaw(row, activeCell.col, p) : "";
  const col = activeCell ? COL_MAP.get(activeCell.col) : null;
  return (
    <div className="fbar">
      <span className="faddr" title="Sel aktif — ketik langsung atau tekan F2">
        <b>{row ? row.path : "—"}</b>
        <em>{col?.t ?? ""}</em>
      </span>
      <button className="fbtn" data-act="fb-cancel" title="Batal (Esc)" onClick={cancelEdit}>
        ✕
      </button>
      <button className="fbtn ok" data-act="fb-commit" title="Konfirmasi (Enter)" onClick={() => commitEdit()}>
        ✓
      </button>
      <input
        className="finput"
        data-fbar
        value={edit?.value ?? raw}
        placeholder="Nilai / rumus… (mis. =30*((0,6+0,5)/2)*1*1)"
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          const ac = activeCell;
          if (!getEdit() && ac && COL_MAP.get(ac.col)?.editable === "cell" && c && c.byId.get(ac.id)?.type === "item") startEdit(ac.id, ac.col, e.target.value);
        }}
        onChange={(e) => {
          const ed = getEdit();
          if (ed) setUi(pkey("edit"), { ...ed, value: e.target.value });
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            commitEdit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelEdit();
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

  const D = DENSITY[density];
  const rowH = D.h;
  const headH = 26;

  const cols = useMemo(() => order.map((k) => COL_MAP.get(k)).filter((x): x is ColDef => !!x && !hidden[x.k]), [order, hidden]);
  const colKeys = useMemo(() => cols.map((c2) => c2.k), [cols]);
  const colIndex = useMemo(() => new Map(colKeys.map((k, i) => [k, i])), [colKeys]);
  const rowVars = useCallback(
    (w: Record<string, number>) => {
      const ws = cols.map((c2) => w[c2.k] ?? c2.w);
      const stick: Record<string, string> = {};
      let acc = 0;
      for (const c2 of cols) {
        if (c2.k === "no" || c2.k === "name") stick[`--stick-${c2.k}`] = `${acc}px`;
        acc += w[c2.k] ?? c2.w;
      }
      return { "--rab-cols": ws.map((x) => `${x}px`).join(" "), "--w-no": `${ws[0]}px`, "--rab-w": `${ws.reduce((a, b) => a + b, 0)}px`, "--rowH": `${rowH}px`, ...stick } as Record<string, string>;
    },
    [cols, rowH],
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

  const activeCell: { id: string; col: string } | null = gsel?.active?.id === sel ? gsel.active : sel ? { id: sel, col } : gsel?.active ?? null;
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
    if (col !== colKey) setCol(colKey);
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
  const moveCol = (d: number) => {
    const keys = colKeys.length ? colKeys : ["no", "name", "ahsp", "unit", "vol", "price", "total", "bobot"];
    const i = keys.indexOf(col);
    const nc = keys[Math.max(0, Math.min(keys.length - 1, i + d))];
    setCol(nc);
    if (activeCell) setGsel({ boxes: [{ a: { id: activeCell.id, col: nc }, b: { id: activeCell.id, col: nc } }], active: { id: activeCell.id, col: nc } });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onS = () => setScrollTop(el.scrollTop);
    onS();
    el.addEventListener("scroll", onS, { passive: true });
    const ro = new ResizeObserver(() => {
      setViewportH(el.clientHeight);
      setScrollTop(el.scrollTop);
    });
    ro.observe(el);
    setViewportH(el.clientHeight);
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
    const top = r * rowH;
    if (top < el.scrollTop + headH) el.scrollTop = Math.max(0, top - headH);
    else if (top + rowH > el.scrollTop + el.clientHeight) el.scrollTop = top + rowH - el.clientHeight;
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
    const top = r * rowH;
    if (top < el.scrollTop + headH || top + rowH > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, top - el.clientHeight / 2 + rowH);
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
          switch (h.colKey) {
            case "name": out.name = ""; break;
            case "unit": out.unit = ""; break;
            case "code": delete out.code; break;
            case "loc": delete out.loc; break;
            case "cat": delete out.cat; break;
            case "ahsp": delete out.ahsp; break;
            case "vol": out.qty = 0; delete out.qtyExpr; break;
            case "price": out.price = 0; delete out.priceExpr; break;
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
        for (let i = r0 + 1; i <= r1; i++) hits.push({ id: visible[i].id, colKey, value });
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
          if (h.colKey === "vol") {
            if (out.vol?.length) continue;
            const v = parseNumeric(h.value);
            out.qty = v.ok ? (v.value as number) : 0;
            delete out.qtyExpr;
          } else if (h.colKey === "price") {
            if (out.ahsp) continue;
            const v = parseNumeric(h.value);
            out.price = v.ok ? (v.value as number) : 0;
            delete out.priceExpr;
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
    const t = selToTSV(visible, visIndex, gsel ?? { boxes: activeCell ? [{ a: activeCell, b: activeCell }] : [], active: activeCell! }, p, colKeys);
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
    const okDirect = a.nError === 0 && a.rows.every((r) => r.status !== "error");
    if (okDirect) {
      const n = pasteRows(text);
      toast(`${n} baris ditempel dari Excel — Ctrl+Z untuk mengurungkan`);
    } else {
      appStore.set({ paste: a }); // pratinjau impor — tidak ada data berubah sebelum disetujui
    }
  };
  useEffect(() => {
    gridHooks.fillDown = fillDown;
    return () => {
      gridHooks.fillDown = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const sum = summarize(p);
  const bulatInfo = sum.bulat !== sum.totalAkhir;
  const visibleItemCount = visible.filter((r) => r.type === "item").length;

  const startColResize = (e: RPE, k: string) => {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const w0 = widths[k] ?? COL_MAP.get(k)?.w ?? 100;
    let w = w0;
    const wrap = wrapRef.current;
    document.body.classList.add("is-resizing-x");
    const move = (ev: PointerEvent) => {
      w = Math.max(32, Math.min(900, w0 + ev.clientX - x0));
      if (wrap) {
        for (const [n, v] of Object.entries(rowVars({ ...widths, [k]: w }))) wrap.style.setProperty(n, v);
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("is-resizing-x");
      setWidths({ ...widths, [k]: w });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const autoFit = (k: string) => {
    const sample = visible.slice(0, 400);
    let max = 8;
    for (const r of sample) {
      const len = cellRaw(r, k, p).length + 2;
      if (len > max) max = len;
    }
    const w = Math.ceil(max * 7) + 24;
    const cap = k === "name" ? 480 : 220;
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
  const toggleCol = (k: string) => {
    const h = { ...hidden };
    if (h[k]) delete h[k];
    else h[k] = true;
    setHidden(h);
  };
  const columnMenu = (): MenuItem[] => [
    { head: "Kolom yang tampil" },
    ...ALL_COLS.map((c2) => ({ label: c2.t, checked: !hidden[c2.k], run: () => toggleCol(c2.k) })),
    { sep: true },
    { label: "Kembalikan kolom bawaan", run: () => { setOrder(RAB_DEFAULT_ORDER); setHidden({}); } },
  ];
  const headerMenu = (k: string): MenuItem[] => [
    { label: hidden[k] ? "Tampilkan kolom" : "Sembunyikan kolom", run: () => toggleCol(k) },
    { label: "Lebar otomatis", run: () => autoFit(k) },
    { sep: true },
    { label: "Geser ke kiri", run: () => moveColOrder(k, -1) },
    { label: "Geser ke kanan", run: () => moveColOrder(k, 1) },
    { sep: true },
    { label: "Atur kolom…", icon: Columns3, run: () => (appStore.set({ menu: { x: 320, y: 260, items: columnMenu() } }), undefined) },
  ];

  // virtualisasi
  const vStart = Math.max(0, Math.floor(scrollTop / rowH) - 8);
  const vEnd = Math.min(visible.length, Math.ceil((scrollTop + viewportH) / rowH) + 8);
  const rowsToRender = visible.slice(vStart, vEnd);
  const totalPad = visible.length * rowH;

  const gselActiveBox = gsel?.boxes[gsel.boxes.length - 1];
  const fillGeom = (() => {
    if (!gselActiveBox || !c) return null;
    const ci1 = Math.max(colIndex.get(gselActiveBox.a.col) ?? 0, colIndex.get(gselActiveBox.b.col) ?? 0);
    const lefts = cols.reduce<number[]>((acc, c2) => {
      acc.push((acc.length ? acc[acc.length - 1] : 0) + (widths[c2.k] ?? c2.w));
      return acc;
    }, []);
    const left = (lefts[ci1 - 1] ?? 0) + (widths[colKeys[ci1]] ?? COL_MAP.get(colKeys[ci1])?.w ?? 100);
    const ri = Math.max(visIndex.get(gselActiveBox.a.id) ?? 0, visIndex.get(gselActiveBox.b.id) ?? 0);
    return { left: left - 5, top: Math.min(ri * rowH + rowH - 5, Math.max(0, totalPad - 5)) };
  })();

  const beginFill = (e: RPE) => {
    e.preventDefault();
    e.stopPropagation();
    const el = scrollRef.current;
    const startBox = gsel?.boxes[gsel.boxes.length - 1];
    if (!el || !startBox || !p) return;
    const srcFrom = Math.min(visIndex.get(startBox.a.id) ?? 0, visIndex.get(startBox.b.id) ?? 0);
    let lastRow = Math.max(visIndex.get(startBox.a.id) ?? 0, visIndex.get(startBox.b.id) ?? 0);
    const boxes0 = gsel?.boxes ?? [];
    const move = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const ri = Math.max(0, Math.min(visible.length - 1, Math.floor((ev.clientY - rect.top + el.scrollTop) / rowH)));
      lastRow = ri;
      const boxes = [...boxes0.slice(0, -1), { ...startBox, b: { ...startBox.b, id: visible[ri]?.id ?? startBox.b.id } }];
      setGsel({ boxes, active: gsel!.active });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const srcTo = Math.max(visIndex.get(startBox.a.id) ?? 0, visIndex.get(startBox.b.id) ?? 0);
      const targetEnd = lastRow;
      if (targetEnd <= srcTo) return;
      const srcRows = visible.slice(srcFrom, srcTo + 1);
      const patches = new Map<string, Record<string, unknown>>();
      for (let i = srcTo + 1; i <= Math.min(targetEnd, visible.length - 1); i++) {
        const src = srcRows[(i - srcFrom) % srcRows.length];
        const dst = visible[i];
        const patch: Record<string, unknown> = {};
        for (const colKey of colKeys) {
          if (!EDITABLE_COLS.has(colKey)) continue;
          const value = cellRaw(src, colKey, p);
          switch (colKey) {
            case "name": patch.name = value; break;
            case "unit": patch.unit = value; break;
            case "code": patch.code = value || undefined; break;
            case "loc": patch.loc = value || undefined; break;
            case "cat": patch.cat = value || undefined; break;
            case "ahsp": patch.ahsp = value ? value.toUpperCase() : undefined; break;
            case "vol": {
              if (dst.item.vol?.length) continue;
              const v = parseNumeric(value);
              if (v.ok) { patch.qty = v.value as number; patch.qtyExpr = value.startsWith("=") ? value : undefined; }
              break;
            }
            case "price": {
              if (dst.ahsp) continue;
              const v = parseNumeric(value);
              if (v.ok) { patch.price = v.value as number; patch.priceExpr = value.startsWith("=") ? value : undefined; }
              break;
            }
          }
        }
        patches.set(dst.id, patch);
      }
      if (patches.size) mutate(`Isi ke bawah (${patches.size} baris)`, (pp) => ({ ...pp, items: pp.items.map((it) => (patches.has(it.id) ? { ...it, ...patches.get(it.id) } : it)) }));
      toast(`${patches.size} baris diisi (pola seleksi) — Ctrl+Z untuk mengurungkan`);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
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
    if (meta && k === "Enter") return void (e.preventDefault(), fillDown());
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
          if (t) last.b = { ...last.b, id: t.id };
        } else {
          const ci = (colIndex.get(last.b.col) ?? 0) + (k === "ArrowRight" ? 1 : -1);
          last.b = { ...last.b, col: colKeys[Math.max(0, Math.min(colKeys.length - 1, ci))] };
        }
        boxes[boxes.length - 1] = last;
        setGsel({ boxes, active: activeCell });
        return;
      }
      e.preventDefault();
      if (meta && (k === "ArrowDown" || k === "ArrowUp")) return jumpBoundary(k === "ArrowDown" ? 1 : -1);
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
      const t = k === "Home" ? visible[0] : visible[visible.length - 1];
      if (t) {
        pendingScroll.current = true;
        selectItem(t.id);
        const cc = col ?? "name";
        setGsel({ boxes: [{ a: { id: t.id, col: cc }, b: { id: t.id, col: cc } }], active: { id: t.id, col: cc } });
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
    if (el.closest("input,select,textarea,button:not([data-tw])")) return;
    const h = el.closest("[data-row]") as HTMLElement | null;
    if (!h || e.button !== 0) return;
    const id = h.dataset.row!;
    const cell = (el.closest("[data-col]") as HTMLElement | null)?.dataset.col ?? "name";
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
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(Math.max(0.75, Math.min(1.5, Math.round((zoom + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10)));
    }
  };

  return (
    <div className="rab" ref={wrapRef} style={rowVars(widths) as CSSProperties}>
      <FormulaBar p={p} activeCell={activeCell} edit={edit} />
      <div className="ptool">
        <label className="srch" title="Saring baris (Ctrl+F)">
          <Search />
          <input id="rab-filter" value={filter} placeholder="Cari uraian / AHSP / kode…" onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setFilter(""), rabApi.focus())} />
        </label>
        <select className="qfilter" data-qfilter value={qfilter} title="Filter cepat" onChange={(e) => setQfilter(e.target.value)}>
          {QUICK_FILTER.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
        <span className="sep" />
        <button className="tbtn" onClick={() => setAllCollapsed(false)} title="Buka semua bab">
          <ChevronsUpDown />
        </button>
        <button className="tbtn" onClick={() => setAllCollapsed(true)} title="Lipat semua bab">
          <ChevronsDownUp />
        </button>
        <button className="tbtn" onClick={() => { const el = scrollRef.current; const r = activeCell ? visIndex.get(activeCell.id) : undefined; if (el && r !== undefined) el.scrollTop = Math.max(0, r * rowH - el.clientHeight / 2); }} title="Kembali ke pekerjaan aktif (Ctrl+G)">
          <LocateFixed />
        </button>
        <button className="tbtn" onClick={() => stepMatch(1, filter, c, visible, sel)} title="Hasil berikutnya (F3)">
          <ChevronDown />
        </button>
        <button className="tbtn" onClick={() => stepMatch(-1, filter, c, visible, sel)} title="Hasil sebelumnya (Shift+F3)">
          <ChevronUp />
        </button>
        <span className="sep" />
        <button className="tbtn" data-act="add-item" onClick={() => addAndEdit("item")} title="Tambah pekerjaan (Insert)">
          <Plus />
          <span className="lbl">Pekerjaan</span>
        </button>
        <button className="tbtn" data-act="add-bab" onClick={() => addAndEdit("bab")} title="Tambah bab (Alt+B)">
          <Rows2 />
          <span className="lbl">Bab</span>
        </button>
        <button className="tbtn" onClick={() => setFormulaBar(!formulaBar)} title="Tampilkan / sembunyikan formula bar">
          <LayoutTemplate />
        </button>
        <button className="tbtn" data-act="columns" onClick={(e) => openMenu(e, columnMenu())} title="Atur kolom yang tampil">
          <Columns3 />
        </button>
        <span className="sep" />
        <button className="tbtn" onClick={() => setDensity(density === "compact" ? "standard" : density === "standard" ? "comfortable" : "compact")} title={`Kepadatan: ${density}`}>
          <Rows2 style={{ width: density === "compact" ? 12 : density === "standard" ? 15 : 19 }} />
        </button>
        <button className="tbtn" onClick={() => setZoom(Math.max(0.75, Math.round((zoom - 0.1) * 10) / 10))} title="Perkecil (Ctrl+roda)">
          <ZoomOut />
        </button>
        <span className="zoomlbl">{Math.round(zoom * 100)}%</span>
        <button className="tbtn" onClick={() => setZoom(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10))} title="Perbesar (Ctrl+roda)">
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
        {issueCount > 0 && <span className="chip warn" title="Jumlah pekerjaan bermasalah">{issueCount} !</span>}
        {nNote > 0 && <span className="chip">{nNote} catatan</span>}
        {edit && <span className="chip draft">Draf sel</span>}
      </div>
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
          const t = selToTSV(visible, visIndex, gsel ?? { boxes: activeCell ? [{ a: activeCell, b: activeCell }] : [], active: activeCell! }, p, colKeys);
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
            openMenu(e, headerMenu(k));
            return;
          }
          const rh = el.closest("[data-row]") as HTMLElement | null;
          if (rh) rabRowMenu(rh.dataset.row!).length && openMenu(e, rabRowMenu(rh.dataset.row!));
        }}
      >
        <div className="rab-inner">
          <div className="rh">
            {cols.map((x, i) => (
              <div key={x.k} data-col={x.k} className={cls("hc", x.num && "num", x.k === "no" && "sk0", x.k === "name" && "sk1")} title={x.tip}>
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
                total={c.total}
                notes={p.notes}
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
        <span className="grow" />
        <span title="Biaya langsung (dasar RAP)">
          Biaya langsung <b>Rp {rp(sum.rap)}</b>
        </span>
        <span title="Jumlah harga sebelum pajak (A)">
          Jumlah <b>Rp {rp(sum.a)}</b>
        </span>
        <span className="opt" title={`Dasar pengenaan pajak = A − NONPPN (${rp(sum.x)})`}>
          DPP <b>Rp {rp(sum.dpp)}</b>
        </span>
        <span className="opt">
          PPN {fmt(sum.ppnRate, 0)}% <b>Rp {rp(sum.pajak)}</b>
        </span>
        <span className="tot" title="Total akhir termasuk pajak">
          Total <b>Rp {rp(sum.totalAkhir)}</b>
        </span>
        {bulatInfo && (
          <span className="opt" title="Pembulatan ke bawah kelipatan Rp1.000">
            dibulatkan <b>Rp {rp(sum.bulat)}</b>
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
