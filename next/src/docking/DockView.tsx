"use client";
// DOCKING ENGINE — tampilan. Merender pohon layout, splitter, grup tab, floating window, auto-hide,
// serta drag & drop berbasis pointer event (kompas docking, pratinjau, Esc untuk batal).
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Dock, ExternalLink, GripVertical, Maximize2, Minimize2, MoreVertical, Pin, PinOff, Square, X } from "lucide-react";
import { cls } from "@/core/cls";
import { createStore, useStore } from "@/core/store";
import { PANEL_MAP, panelTitle } from "@/registry/meta";
import { openMenu, toast, type MenuItem } from "@/state/app";
import {
  activate, autoHide, closeGroup, closeOthers, closePanel, defaultFloatRect, dockPanels, floatPanel, getLayout, layoutStore, moveGroup, movePanel, raiseFloat,
  setAutoHideSize, setFloatRect, setFlyout, setFocus, setSizes, toggleMax, useLayout, useLayoutState,
} from "@/state/layout";
import * as M from "./model";
import type { AutoHide, EdgeZone, FloatWin, GroupNode, LayoutNode, Rect, Side, SplitNode, Target, Zone } from "./model";

type Render = (id: string) => ReactNode;
/** Kait perluasan dari shell (mis. indikator kunci konteks pada tab, item menu tambahan). */
export const dockHooks: { badge: (id: string) => ReactNode; extraMenu: (id: string) => MenuItem[] } = { badge: () => null, extraMenu: () => [] };

const EDGES: EdgeZone[] = ["left", "right", "top", "bottom"];
const ZONES: Zone[] = ["center", ...EDGES];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v));
const toRect = (r: DOMRect): Rect => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
const B = 30;
const GAP = 3;

function compassRects(R: Rect): Record<Zone, Rect> {
  const cx = R.x + R.w / 2 - B / 2;
  const cy = R.y + R.h / 2 - B / 2;
  const o = B + GAP;
  return { center: { x: cx, y: cy, w: B, h: B }, left: { x: cx - o, y: cy, w: B, h: B }, right: { x: cx + o, y: cy, w: B, h: B }, top: { x: cx, y: cy - o, w: B, h: B }, bottom: { x: cx, y: cy + o, w: B, h: B } };
}
function rootRects(A: Rect): Record<EdgeZone, Rect> {
  const cx = A.x + A.w / 2 - B / 2;
  const cy = A.y + A.h / 2 - B / 2;
  return { left: { x: A.x + 8, y: cy, w: B, h: B }, right: { x: A.x + A.w - 8 - B, y: cy, w: B, h: B }, top: { x: cx, y: A.y + 8, w: B, h: B }, bottom: { x: cx, y: A.y + A.h - 8 - B, w: B, h: B } };
}
function edgePreview(R: Rect, z: EdgeZone, ratio: number): Rect {
  if (z === "left") return { x: R.x, y: R.y, w: R.w * ratio, h: R.h };
  if (z === "right") return { x: R.x + R.w * (1 - ratio), y: R.y, w: R.w * ratio, h: R.h };
  if (z === "top") return { x: R.x, y: R.y, w: R.w, h: R.h * ratio };
  return { x: R.x, y: R.y + R.h * (1 - ratio), w: R.w, h: R.h * ratio };
}

// ---------- Drag & drop ----------
type Src = { kind: "panel"; panel: string } | { kind: "group"; gid: string } | { kind: "float"; fid: string };
interface Hit {
  target: Target | null;
  preview: Rect | null;
  bar: boolean;
  compass: Rect | null;
  centerOnly: boolean;
  zone: Zone | null;
  rootZone: EdgeZone | null;
  willFloat: boolean;
}
interface DragState extends Hit {
  label: string;
  x: number;
  y: number;
  area: Rect;
  hasRoot: boolean;
}
const dragStore = createStore<{ d: DragState | null }>({ d: null });
const NONE: Hit = { target: null, preview: null, bar: false, compass: null, centerOnly: false, zone: null, rootZone: null, willFloat: false };

function hitTest(x: number, y: number, src: Src): Hit {
  const areaEl = document.getElementById("dock-area");
  if (!areaEl) return NONE;
  const A = toRect(areaEl.getBoundingClientRect());
  const mode = src.kind === "float" ? "compass" : "position";
  const l = getLayout();
  if (!l.root) return inRect(A, x, y) ? { ...NONE, target: { kind: "root", zone: "left" }, preview: A } : { ...NONE, willFloat: mode === "position" };
  const rr = rootRects(A);
  for (const z of EDGES) if (inRect(rr[z], x, y)) return { ...NONE, target: { kind: "root", zone: z }, rootZone: z, preview: edgePreview(A, z, z === "left" || z === "right" ? 0.22 : 0.3) };
  let gEl: HTMLElement | null = null;
  for (const el of document.elementsFromPoint(x, y)) {
    const g = (el as HTMLElement).closest?.("[data-group-id]") as HTMLElement | null;
    if (!g) continue;
    if (src.kind === "float" && g.closest(`[data-float-id="${src.fid}"]`)) continue;
    gEl = g;
    break;
  }
  if (!gEl) return { ...NONE, willFloat: mode === "position" };
  const gid = gEl.dataset.groupId ?? "";
  const g = M.findGroup(l, gid);
  if (!g) return NONE;
  const R = toRect(gEl.getBoundingClientRect());
  const inFloat = !!gEl.closest("[data-float-id]");
  const selfGroup = src.kind === "group" ? src.gid === gid : src.kind === "panel" ? g.tabs.includes(src.panel) : false;
  const single = selfGroup && (src.kind === "group" || g.tabs.length === 1);
  const base: Hit = { ...NONE, compass: R, centerOnly: inFloat };
  const head = gEl.querySelector("[data-grphead]");
  if (head) {
    const H = head.getBoundingClientRect();
    if (y >= H.top && y <= H.bottom) {
      if (src.kind === "group" && selfGroup) return base;
      let idx = 0;
      let bx = H.left + 2;
      gEl.querySelectorAll("[data-tab-id]").forEach((t) => {
        const r = t.getBoundingClientRect();
        if (x > r.left + r.width / 2) {
          idx++;
          bx = r.right;
        }
      });
      return { ...base, zone: "center", target: { kind: "group", gid, zone: "center", index: idx }, preview: { x: bx - 1, y: H.top + 2, w: 3, h: H.height - 4 }, bar: true };
    }
  }
  let zone: Zone | null = null;
  if (mode === "compass") {
    const cr = compassRects(R);
    for (const z of ZONES) if ((z === "center" || !inFloat) && inRect(cr[z], x, y)) zone = z;
    if (!zone) return base;
  } else if (inFloat) zone = "center";
  else {
    const fx = (x - R.x) / R.w;
    const fy = (y - R.y) / R.h;
    const d: Record<EdgeZone, number> = { left: fx, right: 1 - fx, top: fy, bottom: 1 - fy };
    let m: EdgeZone = "left";
    for (const z of EDGES) if (d[z] < d[m]) m = z;
    zone = d[m] < 0.26 ? m : "center";
  }
  if (zone === "center" && selfGroup) return base;
  if (zone !== "center" && single) return base;
  return { ...base, zone, target: { kind: "group", gid, zone }, preview: zone === "center" ? R : edgePreview(R, zone, 0.5) };
}

export function beginDrag(e: RPE, src: Src) {
  if (e.button !== 0 || layoutStore.get().locked) return;
  const l0 = getLayout();
  const sx = e.clientX;
  const sy = e.clientY;
  let active = false;
  const fEl = src.kind === "float" ? document.querySelector<HTMLElement>(`[data-float-id="${src.fid}"]`) : null;
  const f0 = src.kind === "float" ? l0.floats.find((f) => f.id === src.fid) : null;
  if (src.kind === "float" && (!fEl || !f0 || f0.max)) return;
  const fx = fEl?.offsetLeft ?? 0;
  const fy = fEl?.offsetTop ?? 0;
  const srcGroup = src.kind === "group" ? M.findGroup(l0, src.gid) : (f0?.group ?? null);
  const label = src.kind === "panel" ? panelTitle(src.panel) : srcGroup ? (srcGroup.tabs.length > 1 ? `${panelTitle(srcGroup.active)} +${srcGroup.tabs.length - 1} tab` : panelTitle(srcGroup.active)) : "";
  let last: Hit = NONE;
  let lx = sx;
  let ly = sy;
  const area = (): Rect => {
    const el = document.getElementById("dock-area");
    return el ? toRect(el.getBoundingClientRect()) : { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  };
  const move = (ev: PointerEvent) => {
    lx = ev.clientX;
    ly = ev.clientY;
    if (!active) {
      if (Math.hypot(lx - sx, ly - sy) < 5) return;
      active = true;
      document.body.classList.add("is-dragging");
    }
    const A = area();
    if (fEl) {
      fEl.style.left = `${clamp(fx + lx - sx, 80 - fEl.offsetWidth, A.w - 80)}px`;
      fEl.style.top = `${clamp(fy + ly - sy, 0, A.h - 28)}px`;
    }
    last = hitTest(lx, ly, src);
    dragStore.set({ d: { ...last, label, x: lx, y: ly, area: A, hasRoot: !!getLayout().root } });
  };
  const finish = (commit: boolean) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    document.body.classList.remove("is-dragging");
    dragStore.set({ d: null });
    if (!active) return;
    if (!commit) {
      if (fEl) {
        fEl.style.left = `${fx}px`;
        fEl.style.top = `${fy}px`;
      }
      toast("Pemindahan panel dibatalkan (Esc) — susunan tidak berubah");
      return;
    }
    if (src.kind === "float") {
      if (!fEl || !f0) return;
      if (last.target) moveGroup(f0.group.id, last.target);
      else setFloatRect(src.fid, { x: fEl.offsetLeft, y: fEl.offsetTop, w: fEl.offsetWidth, h: fEl.offsetHeight });
      return;
    }
    let target = last.target;
    if (!target && last.willFloat) {
      const A = area();
      const pid = src.kind === "panel" ? src.panel : (srcGroup?.active ?? "");
      const r = defaultFloatRect(getLayout(), pid);
      target = { kind: "float", rect: { ...r, x: clamp(lx - A.x - 60, 0, A.w - r.w), y: clamp(ly - A.y - 12, 0, A.h - r.h) } };
    }
    if (!target) return;
    if (src.kind === "panel") movePanel(src.panel, target);
    else moveGroup(src.gid, target);
  };
  const up = () => finish(true);
  const cancel = () => finish(false);
  const key = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
}

const ZICON: Record<Zone, typeof Square> = { center: Square, left: ArrowLeft, right: ArrowRight, top: ArrowUp, bottom: ArrowDown };

function DragOverlay() {
  const d = useStore(dragStore, (s) => s.d);
  if (!d) return null;
  const cr = d.compass ? compassRects(d.compass) : null;
  const rr = rootRects(d.area);
  const hint = d.target ? (d.target.kind === "root" ? "Dock ke sisi workspace" : d.bar ? "Sisipkan sebagai tab" : d.zone === "center" ? "Gabung sebagai tab" : "Dock di samping panel ini") : d.willFloat ? "Lepas → floating window" : "Geser ke penanda";
  return (
    <div className="drag-layer">
      {d.preview && <div className={cls("drag-preview", d.bar && "bar")} style={{ left: d.preview.x, top: d.preview.y, width: d.preview.w, height: d.preview.h }} />}
      {d.hasRoot &&
        EDGES.map((z) => {
          const I = ZICON[z];
          return (
            <div key={z} className={cls("dz root", d.rootZone === z && "on")} style={{ left: rr[z].x, top: rr[z].y }}>
              <I />
            </div>
          );
        })}
      {cr &&
        ZONES.filter((z) => z === "center" || !d.centerOnly).map((z) => {
          const I = ZICON[z];
          return (
            <div key={z} className={cls("dz", d.zone === z && !d.rootZone && !d.bar && "on")} style={{ left: cr[z].x, top: cr[z].y }}>
              <I />
            </div>
          );
        })}
      <div className="drag-ghost" style={{ left: Math.min(d.x + 14, window.innerWidth - 230), top: Math.min(d.y + 18, window.innerHeight - 30) }}>
        <b>{d.label}</b>
        <span>{hint} · Esc batal</span>
      </div>
    </div>
  );
}

// ---------- Menu panel (alternatif tanpa drag) ----------
export function panelMenu(panel: string, gid: string | null): MenuItem[] {
  const l = getLayout();
  const locked = layoutStore.get().locked;
  const g = gid ? M.findGroup(l, gid) : null;
  const f = g ? M.floatOf(l, g.id) : null;
  const auto = l.autohide.some((a) => a.panel === panel);
  const meta = PANEL_MAP.get(panel);
  const others = M.allGroups(l).filter((x) => x.id !== gid);
  const maxed = g ? (f ? !!f.max : l.max === g.id) : false;
  const root = (zone: EdgeZone, label: string, icon: typeof Square): MenuItem => ({ label, icon, disabled: locked, run: () => movePanel(panel, { kind: "root", zone }) });
  const setFSize = (fw: number, fh: number, center = false): MenuItem => ({
    label: center ? `Pusatkan & ukuran sedang (${fw}×${fh})` : `${fw} × ${fh} px`,
    disabled: locked,
    run: () => {
      if (!f) return;
      const areaEl = document.getElementById("dock-area");
      const aw = areaEl ? areaEl.clientWidth : window.innerWidth;
      const ah = areaEl ? areaEl.clientHeight : window.innerHeight;
      const w = Math.min(fw, Math.max(240, aw - 16));
      const h = Math.min(fh, Math.max(150, ah - 16));
      const x = center ? Math.max(8, Math.round((aw - w) / 2)) : clamp(f.x, 8, Math.max(8, aw - w - 8));
      const y = center ? Math.max(8, Math.round((ah - h) / 2)) : clamp(f.y, 8, Math.max(8, ah - h - 8));
      setFloatRect(f.id, { x, y, w, h });
    },
  });
  const items: (MenuItem | false | null)[] = [
    { head: `${meta?.title ?? panel}${locked ? " · terkunci" : ""}` },
    f || auto ? { label: "Dock kembali ke workspace", icon: Dock, disabled: locked, run: () => dockPanels([panel]) } : null,
    !f ? { label: "Lepas menjadi floating", icon: ExternalLink, keys: "Alt+Shift+F", disabled: locked, run: () => floatPanel(panel) } : null,
    !f && !auto ? { label: "Auto-hide ke tepi", icon: Pin, keys: "Alt+Shift+H", disabled: locked, run: () => autoHide([panel]) } : null,
    g && g.tabs.length > 1 && !f && !auto ? { label: "Auto-hide semua tab di kelompok ini", icon: Pin, disabled: locked, run: () => autoHide([...g.tabs]) } : null,
    g ? { label: maxed ? "Restore ukuran" : "Maksimalkan", icon: maxed ? Minimize2 : Maximize2, keys: "Alt+Shift+Enter", run: () => toggleMax(g.id) } : null,
    f ? { head: "Ukuran jendela (tanpa mouse)" } : null,
    f ? setFSize(380, 260) : null,
    f ? setFSize(560, 400, true) : null,
    f ? setFSize(760, 520) : null,
    { sep: true },
    { head: "Pindahkan ke sisi workspace" },
    root("left", "Kiri", ArrowLeft),
    root("right", "Kanan", ArrowRight),
    root("top", "Atas", ArrowUp),
    root("bottom", "Bawah", ArrowDown),
    g && g.tabs.length > 1 && !f ? { head: "Pisahkan dari kelompok tab" } : null,
    g && g.tabs.length > 1 && !f ? { label: "Pisahkan ke kiri", icon: ArrowLeft, disabled: locked, run: () => movePanel(panel, { kind: "group", gid: g.id, zone: "left" }) } : null,
    g && g.tabs.length > 1 && !f ? { label: "Pisahkan ke kanan", icon: ArrowRight, disabled: locked, run: () => movePanel(panel, { kind: "group", gid: g.id, zone: "right" }) } : null,
    g && g.tabs.length > 1 && !f ? { label: "Pisahkan ke atas", icon: ArrowUp, disabled: locked, run: () => movePanel(panel, { kind: "group", gid: g.id, zone: "top" }) } : null,
    g && g.tabs.length > 1 && !f ? { label: "Pisahkan ke bawah", icon: ArrowDown, disabled: locked, run: () => movePanel(panel, { kind: "group", gid: g.id, zone: "bottom" }) } : null,
    others.length ? { head: "Pindahkan & gabung tab dengan" } : null,
    ...others.map((o): MenuItem => ({ label: o.tabs.slice(0, 3).map(panelTitle).join(", ") + (o.tabs.length > 3 ? "…" : "") + (M.floatOf(l, o.id) ? " (floating)" : ""), disabled: locked, run: () => movePanel(panel, { kind: "group", gid: o.id, zone: "center" }) })),
    ...dockHooks.extraMenu(panel),
    { sep: true },
    { label: "Tutup panel ini", icon: X, keys: "Alt+W", run: () => closePanel(panel) },
    g && g.tabs.length > 1 ? { label: "Tutup tab lain di kelompok ini", run: () => closeOthers(panel) } : null,
    g && g.tabs.length > 1 ? { label: "Tutup semua tab di kelompok ini", run: () => closeGroup(g.id) } : null,
  ];
  return items.filter((x): x is MenuItem => !!x);
}

// ---------- Splitter ----------
function startSplit(e: RPE, s: SplitNode, i: number, el: HTMLElement | null) {
  if (!el || e.button !== 0 || layoutStore.get().locked) return;
  e.preventDefault();
  const a = el.children[i * 2] as HTMLElement;
  const b = el.children[(i + 1) * 2] as HTMLElement;
  const horiz = s.dir === "row";
  const pa = horiz ? a.offsetWidth : a.offsetHeight;
  const pb = horiz ? b.offsetWidth : b.offsetHeight;
  const tot = pa + pb;
  const wsum = s.sizes[i] + s.sizes[i + 1];
  const start = horiz ? e.clientX : e.clientY;
  const min = Math.min(horiz ? 110 : 64, tot / 2);
  const sizes = [...s.sizes];
  const cl = horiz ? "is-resizing-x" : "is-resizing-y";
  document.body.classList.add(cl);
  const move = (ev: PointerEvent) => {
    const na = clamp(pa + (horiz ? ev.clientX : ev.clientY) - start, min, tot - min);
    sizes[i] = (wsum * na) / tot;
    sizes[i + 1] = wsum - sizes[i];
    a.style.flexGrow = String(sizes[i]);
    b.style.flexGrow = String(sizes[i + 1]);
  };
  const done = (commit: boolean) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    document.body.classList.remove(cl);
    if (commit) setSizes(s.id, sizes);
    else {
      a.style.flexGrow = String(s.sizes[i]);
      b.style.flexGrow = String(s.sizes[i + 1]);
    }
  };
  const up = () => done(true);
  const cancel = () => done(false);
  const key = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.stopPropagation();
      done(false);
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
}
function equalize(s: SplitNode, i: number) {
  if (layoutStore.get().locked) return;
  const sizes = [...s.sizes];
  const half = (sizes[i] + sizes[i + 1]) / 2;
  sizes[i] = half;
  sizes[i + 1] = half;
  setSizes(s.id, sizes);
}

function nudgeSplit(s: SplitNode, i: number, deltaFrac: number) {
  if (layoutStore.get().locked) return;
  const sizes = [...s.sizes];
  const wsum = sizes[i] + sizes[i + 1];
  const minW = wsum * 0.1;
  const na = clamp(sizes[i] + wsum * deltaFrac, minW, wsum - minW);
  sizes[i] = na;
  sizes[i + 1] = wsum - na;
  setSizes(s.id, sizes, true);
}

function SplitView({ s, render }: { s: SplitNode; render: Render }) {
  const ref = useRef<HTMLDivElement>(null);
  const horiz = s.dir === "row";
  return (
    <div ref={ref} className={cls("split", s.dir)} data-split={s.id}>
      {s.children.map((c, i) => (
        <Fragment key={c.id}>
          {i > 0 && (
            <div
              className={cls("splitter", s.dir)}
              role="separator"
              tabIndex={0}
              aria-orientation={horiz ? "vertical" : "horizontal"}
              aria-label={horiz ? "Ubah lebar panel — seret atau tekan panah kiri/kanan" : "Ubah tinggi panel — seret atau tekan panah atas/bawah"}
              aria-valuenow={Math.round(((s.sizes[i - 1] ?? 1) / ((s.sizes[i - 1] ?? 1) + (s.sizes[i] ?? 1))) * 100)}
              aria-valuemin={10}
              aria-valuemax={90}
              title="Seret atau fokus lalu tekan panah untuk mengubah ukuran · klik ganda / Enter untuk menyamakan"
              onPointerDown={(e) => startSplit(e, s, i - 1, ref.current)}
              onDoubleClick={() => equalize(s, i - 1)}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 0.1 : e.ctrlKey || e.metaKey ? 0.015 : 0.05;
                if (horiz && e.key === "ArrowLeft") return void (e.preventDefault(), nudgeSplit(s, i - 1, -step));
                if (horiz && e.key === "ArrowRight") return void (e.preventDefault(), nudgeSplit(s, i - 1, step));
                if (!horiz && e.key === "ArrowUp") return void (e.preventDefault(), nudgeSplit(s, i - 1, -step));
                if (!horiz && e.key === "ArrowDown") return void (e.preventDefault(), nudgeSplit(s, i - 1, step));
                if (e.key === "Enter" || e.key === "Home") return void (e.preventDefault(), equalize(s, i - 1));
              }}
            />
          )}
          <div className="split-child" style={{ flex: `${s.sizes[i] ?? 1} 1 0px` }}>
            <NodeView node={c} render={render} />
          </div>
        </Fragment>
      ))}
    </div>
  );
}
function NodeView({ node, render }: { node: LayoutNode; render: Render }) {
  return node.type === "group" ? <GroupView g={node} render={render} /> : <SplitView s={node} render={render} />;
}

// ---------- Grup tab ----------
function GroupView({ g, render, float }: { g: GroupNode; render: Render; float?: FloatWin }) {
  const maxed = useLayoutState((s) => s.live[s.ws]?.max === g.id);
  const focus = useLayoutState((s) => s.focus);
  const stripRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const nTabs = g.tabs.length;
  useLayoutEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [nTabs]);
  useLayoutEffect(() => {
    const el = stripRef.current;
    const t = el?.querySelector<HTMLElement>(`[data-tab-id="${g.active}"]`);
    if (!el || !t) return;
    if (t.offsetLeft < el.scrollLeft) el.scrollLeft = t.offsetLeft;
    else if (t.offsetLeft + t.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = t.offsetLeft + t.offsetWidth - el.clientWidth;
  }, [g.active, overflow, nTabs]);
  const isMax = float ? !!float.max : maxed;
  return (
    <div className={cls("grp", !float && maxed && "max", focus === g.active && "focus")} data-group-id={g.id} onPointerDownCapture={() => setFocus(g.active)}>
      <div
        className="grp-head"
        data-grphead
        onPointerDown={(e) => beginDrag(e, float ? { kind: "float", fid: float.id } : { kind: "group", gid: g.id })}
        onDoubleClick={() => toggleMax(g.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          openMenu(e, panelMenu(g.active, g.id));
        }}
      >
        {float && (
          <span className="grip" title="Seret untuk memindahkan jendela">
            <GripVertical />
          </span>
        )}
        <div className="tabstrip" data-tabstrip role="tablist" ref={stripRef}>
          {g.tabs.map((id, ti) => {
            const meta = PANEL_MAP.get(id);
            if (!meta) return null;
            const Icon = meta.icon;
            return (
              <div
                key={id}
                role="tab"
                tabIndex={id === g.active ? 0 : -1}
                aria-selected={id === g.active}
                className={cls("tab", id === g.active && "active", meta.kind === "doc" && "doc")}
                data-tab-id={id}
                title={`${meta.title} — ${meta.desc}\nSeret tab untuk memindahkan panel ini saja · panah kiri/kanan ganti tab · klik ganda untuk maksimalkan · klik kanan untuk menu`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  activate(g.id, id);
                  beginDrag(e, { kind: "panel", panel: id });
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
                    e.preventDefault();
                    e.stopPropagation();
                    const ni = e.key === "Home" ? 0 : e.key === "End" ? g.tabs.length - 1 : (ti + (e.key === "ArrowRight" ? 1 : -1) + g.tabs.length) % g.tabs.length;
                    const nid = g.tabs[ni];
                    activate(g.id, nid);
                    stripRef.current?.querySelector<HTMLElement>(`[data-tab-id="${nid}"]`)?.focus();
                  } else if (e.key === "Delete") {
                    e.preventDefault();
                    e.stopPropagation();
                    closePanel(id);
                  } else if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    openMenu({ x: rect.left, y: rect.bottom + 2 }, panelMenu(id, g.id));
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  toggleMax(g.id);
                }}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closePanel(id);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  openMenu(e, panelMenu(id, g.id));
                }}
              >
                <Icon className="ico" />
                <span className="tab-t">{meta.title}</span>
                {dockHooks.badge(id)}
                <button className="tab-x" aria-label={`Tutup ${meta.title}`} title={`Tutup ${meta.title}`} onPointerDown={stop} onDoubleClick={stop} onClick={() => closePanel(id)}>
                  <X />
                </button>
              </div>
            );
          })}
        </div>
        <div className="grp-ctl" onPointerDown={stop} onDoubleClick={stop}>
          {overflow && (
            <button
              className="hbtn"
              aria-label="Daftar semua tab di kelompok ini"
              title="Daftar semua tab di kelompok ini"
              onClick={(e) =>
                openMenu(
                  e,
                  g.tabs.map((t) => ({ label: panelTitle(t), icon: PANEL_MAP.get(t)?.icon, checked: t === g.active, run: () => activate(g.id, t) })),
                )
              }
            >
              <ChevronDown />
            </button>
          )}
          <button className="hbtn" data-act="menu" aria-label="Menu panel" title="Menu panel: pindahkan, pisahkan, gabung, float… (Alt+Shift+M)" onClick={(e) => openMenu(e, panelMenu(g.active, g.id))}>
            <MoreVertical />
          </button>
          {float ? (
            <button className="hbtn" data-act="dock" aria-label="Dock kembali ke workspace" title="Dock kembali ke workspace" onClick={() => dockPanels([g.active, ...g.tabs.filter((t) => t !== g.active)])}>
              <Dock />
            </button>
          ) : (
            <>
              <button className="hbtn opt" data-act="autohide" aria-label="Auto-hide ke tepi" title="Auto-hide: sembunyikan panel aktif ke tepi (Alt+Shift+H)" onClick={() => autoHide([g.active])}>
                <Pin />
              </button>
              <button className="hbtn opt" data-act="float" aria-label="Lepas menjadi floating window" title="Lepas panel aktif menjadi floating window (Alt+Shift+F)" onClick={() => floatPanel(g.active)}>
                <ExternalLink />
              </button>
            </>
          )}
          <button className="hbtn opt2" data-act="max" aria-label={isMax ? "Restore panel" : "Maksimalkan panel"} title={isMax ? "Restore (Alt+Shift+Enter)" : "Maksimalkan (Alt+Shift+Enter)"} onClick={() => toggleMax(g.id)}>
            {isMax ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button className="hbtn" data-act="close" aria-label="Tutup panel aktif" title="Tutup panel aktif (Alt+W)" onClick={() => closePanel(g.active)}>
            <X />
          </button>
        </div>
      </div>
      <div className="grp-body" data-panel={g.active}>
        {render(g.active)}
      </div>
    </div>
  );
}

// ---------- Floating window ----------
const HANDLES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
const HANDLE_CURSOR: Record<(typeof HANDLES)[number], string> = {
  n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize",
  ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize",
};
function startResize(e: RPE, f: FloatWin, dir: (typeof HANDLES)[number], el: HTMLElement | null) {
  if (!el || e.button !== 0 || layoutStore.get().locked) return;
  e.preventDefault();
  e.stopPropagation();
  const areaEl = document.getElementById("dock-area");
  const aw = areaEl ? areaEl.clientWidth : window.innerWidth;
  const ah = areaEl ? areaEl.clientHeight : window.innerHeight;
  const r0 = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  const sx = e.clientX;
  const sy = e.clientY;
  const MW = 240;
  const MH = 150;
  let r = { ...r0 };
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - sx;
    const dy = ev.clientY - sy;
    r = { ...r0 };
    if (dir.includes("e")) r.w = clamp(r0.w + dx, MW, Math.max(MW, aw - r0.x + 200));
    if (dir.includes("s")) r.h = clamp(r0.h + dy, MH, Math.max(MH, ah - r0.y));
    if (dir.includes("w")) {
      const nw = Math.max(MW, r0.w - dx);
      r.w = nw;
      r.x = Math.min(r0.x + r0.w - MW, r0.x + r0.w - nw);
    }
    if (dir.includes("n")) {
      const bottom = r0.y + r0.h;
      const ny = clamp(r0.y + dy, 0, Math.max(0, bottom - MH));
      r.y = ny;
      r.h = Math.max(MH, bottom - ny);
    }
    Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  };
  const done = (commit: boolean) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    document.body.classList.remove("is-resizing");
    document.body.style.cursor = "";
    if (commit) setFloatRect(f.id, r);
    else Object.assign(el.style, { left: `${r0.x}px`, top: `${r0.y}px`, width: `${r0.w}px`, height: `${r0.h}px` });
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
  document.body.classList.add("is-resizing");
  document.body.style.cursor = HANDLE_CURSOR[dir];
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
}

function FloatView({ f, area, render }: { f: FloatWin; area: { w: number; h: number }; render: Render }) {
  const ref = useRef<HTMLDivElement>(null);
  const aw = area.w || 4000;
  const ah = area.h || 4000;
  const w = Math.min(f.w, Math.max(240, aw));
  const h = Math.min(f.h, Math.max(150, ah));
  // Jaminan: title bar selalu dapat dijangkau walau viewport mengecil.
  const x = clamp(f.x, 80 - w, aw - 80);
  const y = clamp(f.y, 0, ah - 28);
  const style = f.max ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: 60 + f.z } : { left: x, top: y, width: w, height: h, zIndex: 60 + f.z };
  return (
    <div ref={ref} className={cls("float", f.max && "max")} data-float-id={f.id} style={style} onPointerDownCapture={() => raiseFloat(f.id)}>
      <GroupView g={f.group} render={render} float={f} />
      {!f.max && HANDLES.map((d) => <div key={d} data-rz={d} className={`rz rz-${d}`} onPointerDown={(e) => startResize(e, f, d, ref.current)} />)}
    </div>
  );
}

// ---------- Auto-hide ----------
function Strip({ side, items }: { side: Side; items: AutoHide[] }) {
  const flyout = useLayoutState((s) => s.flyout);
  if (!items.length) return null;
  return (
    <div className={cls("ah-strip", side)}>
      {items.map((a) => {
        const m = PANEL_MAP.get(a.panel);
        if (!m) return null;
        const I = m.icon;
        return (
          <button
            key={a.panel}
            className={cls("ah-tab", flyout === a.panel && "on")}
            data-ah={a.panel}
            title={`${m.title} (auto-hide) — klik untuk menampilkan, klik kanan untuk pilihan`}
            onClick={() => setFlyout(flyout === a.panel ? null : a.panel)}
            onContextMenu={(e) => {
              e.preventDefault();
              openMenu(e, panelMenu(a.panel, null));
            }}
          >
            <I className="ico" />
            <span>{m.title}</span>
          </button>
        );
      })}
    </div>
  );
}

function Flyout({ a, render }: { a: AutoHide; render: Render }) {
  const ref = useRef<HTMLDivElement>(null);
  const m = PANEL_MAP.get(a.panel);
  if (!m) return null;
  const I = m.icon;
  const horiz = a.side !== "bottom";
  const style = horiz ? { width: a.size } : { height: a.size };
  const rz = (e: RPE) => {
    const el = ref.current;
    if (!el || e.button !== 0 || layoutStore.get().locked) return;
    e.preventDefault();
    e.stopPropagation();
    const areaEl = document.getElementById("dock-area");
    const maxS = Math.max(220, (areaEl ? (horiz ? areaEl.clientWidth : areaEl.clientHeight) : 900) - 48);
    const s0 = horiz ? el.offsetWidth : el.offsetHeight;
    const p0 = horiz ? e.clientX : e.clientY;
    let s = s0;
    const cl = horiz ? "is-resizing-x" : "is-resizing-y";
    document.body.classList.add(cl);
    const move = (ev: PointerEvent) => {
      const d = (horiz ? ev.clientX : ev.clientY) - p0;
      s = clamp(a.side === "left" ? s0 + d : s0 - d, 180, maxS);
      if (horiz) el.style.width = `${s}px`;
      else el.style.height = `${s}px`;
    };
    const done = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      document.body.classList.remove(cl);
      if (commit) setAutoHideSize(a.panel, s);
      else if (horiz) el.style.width = `${s0}px`;
      else el.style.height = `${s0}px`;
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
  return (
    <div ref={ref} className={cls("flyout", a.side)} style={style} data-flyout={a.panel} onPointerDownCapture={() => setFocus(a.panel)}>
      <div className="grp-head">
        <div className="fly-title">
          <I className="ico" />
          <span>{m.title}</span>
          <em>auto-hide</em>
        </div>
        <div className="grp-ctl">
          <button className="hbtn" data-act="pin" aria-label="Pin panel ke workspace" title="Pin: dock permanen di workspace" onClick={() => dockPanels([a.panel])}>
            <PinOff />
          </button>
          <button className="hbtn" aria-label="Lepas menjadi floating" title="Lepas menjadi floating" onClick={() => floatPanel(a.panel)}>
            <ExternalLink />
          </button>
          <button className="hbtn" aria-label="Sembunyikan flyout" title="Sembunyikan (Esc)" onClick={() => setFlyout(null)}>
            <X />
          </button>
        </div>
      </div>
      <div className="grp-body" data-panel={a.panel}>
        {render(a.panel)}
      </div>
      <div
        className={cls("fly-rz", a.side)}
        data-fly-rz={a.side}
        role="separator"
        tabIndex={0}
        aria-orientation={horiz ? "vertical" : "horizontal"}
        aria-label={`Ubah ukuran flyout ${m.title}`}
        title="Seret atau tekan panah untuk mengubah ukuran flyout"
        onPointerDown={rz}
        onKeyDown={(e) => {
          if (layoutStore.get().locked) return;
          const step = e.shiftKey ? 48 : 20;
          if (horiz && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            e.preventDefault();
            const sign = (a.side === "left" ? 1 : -1) * (e.key === "ArrowRight" ? 1 : -1);
            setAutoHideSize(a.panel, clamp(a.size + sign * step, 180, Math.max(220, window.innerWidth - 80)));
          } else if (!horiz && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            e.preventDefault();
            const sign = e.key === "ArrowUp" ? 1 : -1;
            setAutoHideSize(a.panel, clamp(a.size + sign * step, 140, Math.max(200, window.innerHeight - 160)));
          }
        }}
      />
    </div>
  );
}

// ---------- Root ----------
export function DockView({ render, empty }: { render: Render; empty: ReactNode }) {
  const layout = useLayout();
  const flyout = useLayoutState((s) => s.flyout);
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!flyout) return;
    const on = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.(".flyout, .ah-strip, .ctx-menu, .dlg-back, .ribbon, .titlebar, .palette")) return;
      setFlyout(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setFlyout(null);
    };
    window.addEventListener("pointerdown", on, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", on, true);
      window.removeEventListener("keydown", key);
    };
  }, [flyout]);
  const ah = (side: Side) => layout.autohide.filter((a) => a.side === side);
  const fly = flyout ? layout.autohide.find((a) => a.panel === flyout) : null;
  return (
    <div className="dock-wrap">
      <Strip side="left" items={ah("left")} />
      <div className="dock-col">
        <div id="dock-area" ref={areaRef} className="dock-area">
          {layout.root ? <NodeView node={layout.root} render={render} /> : empty}
          {layout.floats.map((f) => (
            <FloatView key={f.id} f={f} area={size} render={render} />
          ))}
          {fly && <Flyout key={fly.panel} a={fly} render={render} />}
        </div>
        <Strip side="bottom" items={ah("bottom")} />
      </div>
      <Strip side="right" items={ah("right")} />
      <DragOverlay />
    </div>
  );
}
