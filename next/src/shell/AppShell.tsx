"use client";
// APPLICATION SHELL — satu jendela utama: title bar, ribbon, area dock, status bar, serta overlay (menu, dialog, palet).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check, ChevronDown, CircleAlert, Copy, Crosshair, FilePlus2, FolderOpen, Info, LayoutGrid, Lock, Minus, RotateCcw, Search, ShieldCheck, Square, Table2, TriangleAlert, X,
} from "lucide-react";
import { cls } from "@/core/cls";
import { fmtTime, rp } from "@/core/format";
import { saveIndicator, usePersistState, useStore } from "@/core/store";
import { SAMPLE_ID } from "@/data/sample";
import { dockHooks, DockView } from "@/docking/DockView";
import * as M from "@/docking/model";
import { modelForProject } from "@/domain/bim";
import { compute } from "@/domain/compute";
import { LockBadge } from "@/panels/common";
import type { EditDraft } from "@/panels/rabActions";
import { CMD, COMMANDS, newProjectDialog, runCmd, wsMenu } from "@/registry/commands";
import { PANEL_MAP, PANELS } from "@/registry/meta";
import { renderPanel } from "@/registry/panels";
import { appStore, closeMenu, openDialog, openMenu, type DialogSpec, type MenuItem } from "@/state/app";
import { getLayout, layoutStore, openPanel, resetWorkspace, useLayout, wsName } from "@/state/layout";
import { PasteReview } from "@/panels/PasteReview";
import { FindReplace } from "@/panels/FindReplace";
import { closeProject, deleteProject, getComputed, importProjectFile, openProject, projectStore, saveProjectNow, useComputed, useProject } from "@/state/project";
import { loadBenchProject, runBench } from "@/state/project";
import { summarize } from "@/domain/compute";
import { isLocked, selectItem, toggleLock, usePUi, useSel } from "@/state/ui";
import { Ribbon } from "./Ribbon";

dockHooks.badge = (id) => (PANEL_MAP.get(id)?.sync ? <LockBadge id={id} /> : null);
dockHooks.extraMenu = (id) =>
  PANEL_MAP.get(id)?.sync ? [{ sep: true }, { label: isLocked(id) ? "Lepas kunci konteks (ikuti pilihan aktif)" : "Kunci konteks pada pekerjaan aktif", icon: Lock, keys: "Alt+L", run: () => toggleLock(id) }] : [];

const below = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.bottom + 2 };
};
const KEYMAP = new Map(COMMANDS.filter((c) => c.keys).map((c) => [c.keys as string, c]));
const NATIVE_IN_FIELD = new Set(["Ctrl+Z", "Ctrl+Y", "Ctrl+A", "Ctrl+C", "Ctrl+V", "Ctrl+X", "Ctrl+Delete", "Ctrl+F"]);

function projectMenu(): MenuItem[] {
  const s = projectStore.get();
  return [
    { head: "Proyek" },
    ...s.order.map((id): MenuItem => {
      const p = s.projects[id];
      return { label: `${p.info.name}${p.sample ? "  (contoh)" : ""}`, checked: id === s.activeId, run: () => openProject(id) };
    }),
    { sep: true },
    { label: "Proyek baru…", icon: FilePlus2, keys: "Alt+N", run: newProjectDialog },
    { label: "Kelola proyek…", icon: FolderOpen, run: () => appStore.set({ file: true }) },
  ];
}

function QBtn({ id }: { id: string }) {
  const c = CMD.get(id);
  if (!c) return null;
  const I = c.icon;
  return (
    <button className="qbtn" data-cmd={id} disabled={c.enabled ? !c.enabled() : false} title={`${c.title}${c.keys ? ` (${c.keys})` : ""}`} onClick={c.run}>
      <I />
    </button>
  );
}

function TitleBar() {
  const p = useProject();
  const ps = useStore(projectStore, (s) => s);
  const ls = useStore(layoutStore, (s) => s);
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const dirty = p ? (ps.dirty[p.id] ?? 0) : 0;
  const persist = usePersistState(projectStore);
  const ind = saveIndicator(dirty, persist, p && ps.savedAt[p.id] ? fmtTime(ps.savedAt[p.id]) : null);
  const closeMsg =
    persist.status === "failed"
      ? `Penyimpanan browser terakhir GAGAL${persist.error ? ` (${persist.error})` : ""}.${dirty > 0 ? ` Ada ${dirty} perubahan yang belum ditandai tersimpan.` : ""} Perubahan belum tentu aman di penyimpanan lokal — ekspor JSON dulu sebagai cadangan sebelum menutup bila perlu.`
      : persist.status === "ok"
        ? `Ada ${dirty} perubahan yang belum ditandai tersimpan. Perubahan tetap aman di penyimpanan lokal dan akan muncul lagi saat proyek dibuka.`
        : `Ada perubahan yang belum tertulis terverifikasi ke penyimpanan lokal${dirty > 0 ? ` (${dirty} perubahan belum ditandai tersimpan)` : ""}. Penulisan draf masih berjalan; perubahan yang belum tertulis dapat hilang bila tab ditutup paksa.`;
  return (
    <div className="titlebar">
      <div className="brand" title="Titik Rancang Estimator NEXT — prototipe Putaran 1">
        <span className="dot" />
        <b>TITIK RANCANG</b>
        <span className="sub">Estimator NEXT</span>
      </div>
      <div className="qat">
        <QBtn id="file.save" />
        <QBtn id="edit.undo" />
        <QBtn id="edit.redo" />
        <QBtn id="file.new" />
      </div>
      <button className="tb-proj" data-act="project-menu" title="Proyek aktif — klik untuk berpindah proyek atau membuat proyek baru" onClick={(e) => openMenu(below(e.currentTarget), projectMenu())}>
        <span>{p ? p.info.name : "Belum ada proyek terbuka"}</span>
        <ChevronDown />
      </button>
      {p && (
        <span className={cls("tb-state", ind.tone !== "ok" && "dirty")} title={ind.title}>
          {ind.label}
        </span>
      )}
      <button className="tb-search" data-act="palette" title="Cari perintah, panel atau pekerjaan (Ctrl+K atau Alt+Q)" onClick={() => appStore.set({ palette: true })}>
        <Search />
        <span>Cari perintah, panel, pekerjaan…</span>
        <kbd>Ctrl+K</kbd>
      </button>
      <span className="grow" />
      <button className="tb-ws" data-act="ws-menu" title="Workspace: susunan panel. Berganti workspace tidak mengubah data proyek." onClick={(e) => openMenu(below(e.currentTarget), wsMenu())}>
        <LayoutGrid />
        <span>{wsName(ls)}</span>
        <ChevronDown />
      </button>
      <div className="winctl">
        <button disabled title="Minimize — ditangani jendela Windows pada versi desktop (tidak tersedia di simulasi browser)">
          <Minus />
        </button>
        <button
          title={fs ? "Restore (keluar layar penuh)" : "Maximize (layar penuh)"}
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen().catch(() => undefined);
          }}
        >
          {fs ? <Copy /> : <Square />}
        </button>
        <button className="close" title="Tutup proyek (kembali ke daftar proyek)" onClick={() => (p ? (dirty > 0 || persist.status !== "ok" ? openDialog({ title: "Tutup Proyek", message: closeMsg, okLabel: "Tutup Proyek", onOk: closeProject }) : closeProject()) : undefined)}>
          <X />
        </button>
      </div>
    </div>
  );
}

function StatusBar() {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const ps = useStore(projectStore, (s) => s);
  const msg = useStore(appStore, (s) => s.msg);
  const locked = useStore(layoutStore, (s) => s.locked);
  const layout = useLayout();
  const [edit] = usePUi<EditDraft | null>("edit", null);
  if (!p || !c) return <div className="statusbar"><span className="sb">Belum ada proyek terbuka</span><span className="grow" />{msg && <span className="sb msg">{msg.text}</span>}<span className="grow" /><span className="sb">Titik Rancang Estimator NEXT</span></div>;
  const dirty = ps.dirty[p.id] ?? 0;
  const persist = usePersistState(projectStore);
  const ind = saveIndicator(dirty, persist, ps.savedAt[p.id] ? fmtTime(ps.savedAt[p.id]) : null);
  const row = sel ? c.byId.get(sel) : null;
  const nE = c.issues.filter((i) => i.sev === "error").length;
  const nW = c.issues.filter((i) => i.sev === "warn").length;
  const bimOpen = M.openPanels(layout).some((id) => PANEL_MAP.get(id)?.bim);
  const isMax = !!layout.max || layout.floats.some((f) => f.max);
  const sum = summarize(p);
  return (
    <div className="statusbar">
      <span className={cls("sb", ind.tone !== "ok" && "warn")} data-sb="save" title={ind.title}>
        {ind.label}
      </span>
      {row && (
        <button className="sb link grow-s" data-sb="active" title="Pekerjaan aktif — klik untuk menuju barisnya di RAB (Ctrl+G)" onClick={() => runCmd("rab.goto")}>
          <Crosshair />
          <b>{row.path}</b>
          <span>{row.name || "(tanpa uraian)"}</span>
        </button>
      )}
      <span className="sb">{c.nItems} pekerjaan</span>
      <button className={cls("sb link", nE ? "err" : nW ? "warn" : "ok")} data-sb="valid" title="Status validasi — klik untuk membuka panel Validasi" onClick={() => openPanel("tool.valid")}>
        {nE ? <CircleAlert /> : nW ? <TriangleAlert /> : <ShieldCheck />}
        {nE || nW ? `${nE} galat · ${nW} peringatan` : "Validasi bersih"}
      </button>
      {bimOpen && (
        <span className="sb" title="Tidak ada koneksi Revit/IFC asli pada prototipe ini">
          Model: {p.hasModel ? `simulasi · ${modelForProject(p).length} elemen` : "tidak ditautkan"}
        </span>
      )}
      {edit && <span className="sb draft">Draf sel belum dikonfirmasi</span>}
      <span className="grow" />
      {msg && (
        <span className="sb msg" title={msg.text}>
          <Info />
          {msg.text}
        </span>
      )}
      {locked && (
        <button className="sb link warn" onClick={() => runCmd("ws.lock")} title="Klik untuk melepas kunci layout">
          <Lock /> Layout terkunci
        </button>
      )}
      {isMax && (
        <button className="sb link" onClick={() => runCmd("view.max")} title="Alt+Shift+Enter">
          Panel dimaksimalkan — klik untuk restore
        </button>
      )}
      <span className="sb opt" data-sb="rap" title="Biaya langsung (dasar RAP)">
        RAP <b>Rp {rp(sum.rap)}</b>
      </span>
      <span className="sb total" data-sb="total" title={`Jumlah sebelum pajak Rp ${rp(sum.a)} · DPP Rp ${rp(sum.dpp)} · PPN ${sum.ppnRate}% Rp ${rp(sum.pajak)}`}>
        Total akhir <b>Rp {rp(sum.totalAkhir)}</b>
      </span>
    </div>
  );
}

function ContextMenu() {
  const m = useStore(appStore, (s) => s.menu);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!m || !ref.current) return setPos(null);
    const r = ref.current.getBoundingClientRect();
    setPos({ x: Math.max(4, Math.min(m.x, window.innerWidth - r.width - 4)), y: Math.max(4, Math.min(m.y, window.innerHeight - r.height - 4)) });
  }, [m]);
  useEffect(() => {
    if (!m) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeMenu();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu();
      }
    };
    const any = () => closeMenu();
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", any);
    window.addEventListener("blur", any);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", any);
      window.removeEventListener("blur", any);
    };
  }, [m]);
  if (!m) return null;
  return (
    <div ref={ref} className="ctx-menu" style={{ left: pos?.x ?? m.x, top: pos?.y ?? m.y, visibility: pos ? "visible" : "hidden" }}>
      {m.items.map((it, i) =>
        it.sep ? (
          <div key={i} className="mi-sep" />
        ) : it.head ? (
          <div key={i} className="mi-head">
            {it.head}
          </div>
        ) : (
          <button
            key={i}
            className={cls("mi", it.danger && "danger")}
            disabled={it.disabled}
            onClick={() => {
              closeMenu();
              it.run?.();
            }}
          >
            <span className="mi-ico">{it.checked ? <Check /> : it.icon ? <it.icon /> : null}</span>
            <span className="mi-l">{it.label}</span>
            {it.keys && <kbd>{it.keys}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}

function DialogInner({ d }: { d: DialogSpec }) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries((d.fields ?? []).map((f) => [f.key, f.value])));
  const close = () => appStore.set({ dialog: null });
  return (
    <div className="dlg-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <form
        className="dlg"
        onSubmit={(e) => {
          e.preventDefault();
          close();
          d.onOk(vals);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") close();
        }}
      >
        <div className="dlg-h">{d.title}</div>
        {d.message && <p>{d.message}</p>}
        {d.fields?.map((f, i) => (
          <label key={f.key}>
            <span>{f.label}</span>
            {f.options ? (
              <select value={vals[f.key]} data-field={f.key} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}>
                {f.options.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            ) : (
              <input autoFocus={i === 0} data-field={f.key} value={vals[f.key]} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="dlg-act">
          <button type="button" className="btn" onClick={close}>
            Batal
          </button>
          <button type="submit" className={cls("btn primary", d.danger && "danger")} data-act="dlg-ok" autoFocus={!d.fields?.length}>
            {d.okLabel ?? "OK"}
          </button>
        </div>
      </form>
    </div>
  );
}
function Dialog() {
  const d = useStore(appStore, (s) => s.dialog);
  return d ? <DialogInner key={d.title} d={d} /> : null;
}

interface PalItem {
  key: string;
  title: string;
  sub: string;
  keys?: string;
  icon: typeof Table2;
  run: () => void;
}
function PaletteInner() {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const close = () => appStore.set({ palette: false });
  const items = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const out: PalItem[] = COMMANDS.filter((c) => !c.menu && (!c.enabled || c.enabled()) && (!ql || c.title.toLowerCase().includes(ql) || c.cat.toLowerCase().includes(ql) || (c.short ?? "").toLowerCase().includes(ql)))
      .slice(0, ql ? 40 : 14)
      .map((c) => ({ key: c.id, title: c.title, sub: c.cat, keys: c.keys, icon: c.icon, run: c.run }));
    const c = getComputed();
    if (c && ql.length >= 2)
      c.rows
        .filter((r) => r.name.toLowerCase().includes(ql) || r.path.toLowerCase() === ql || r.ahsp.toLowerCase() === ql)
        .slice(0, 14)
        .forEach((r) =>
          out.push({
            key: r.id,
            title: `${r.path}  ${r.name}`,
            sub: r.type === "group" ? "Bab / sub bab" : "Pekerjaan",
            icon: Table2,
            run: () => {
              openPanel("doc.rab");
              selectItem(r.id, true);
            },
          }),
        );
    return out;
  }, [q]);
  const cur = Math.min(idx, Math.max(0, items.length - 1));
  useEffect(() => {
    listRef.current?.querySelector(".pal-i.on")?.scrollIntoView({ block: "nearest" });
  }, [cur]);
  const run = (it?: PalItem) => {
    if (!it) return;
    close();
    it.run();
  };
  return (
    <div className="dlg-back top" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="palette">
        <div className="pal-in">
          <Search />
          <input
            autoFocus
            value={q}
            placeholder="Ketik nama perintah, panel, workspace, atau uraian pekerjaan…"
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") close();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx(Math.min(items.length - 1, cur + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx(Math.max(0, cur - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(items[cur]);
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="pal-list" ref={listRef}>
          {items.map((it, i) => (
            <button key={it.key} className={cls("pal-i", i === cur && "on")} onPointerMove={() => i !== cur && setIdx(i)} onClick={() => run(it)}>
              <it.icon />
              <span className="pal-t">{it.title}</span>
              <span className="pal-s">{it.sub}</span>
              {it.keys && <kbd>{it.keys}</kbd>}
            </button>
          ))}
          {!items.length && <div className="pal-none">Tidak ada hasil untuk &quot;{q}&quot;</div>}
        </div>
      </div>
    </div>
  );
}
function Palette() {
  const open = useStore(appStore, (s) => s.palette);
  return open ? <PaletteInner /> : null;
}

function ProjectList({ onPick }: { onPick?: () => void }) {
  const ps = useStore(projectStore, (s) => s);
  return (
    <div className="plist">
      {ps.order.map((id) => {
        const p = ps.projects[id];
        if (!p) return null;
        const c = compute(p);
        return (
          <div key={id} className={cls("pitem", id === ps.activeId && "on")}>
            <button
              className="pmain"
              data-project={id}
              onClick={() => {
                openProject(id);
                onPick?.();
              }}
            >
              <b>{p.info.name}</b>
              <span>
                {c.nItems} pekerjaan · Rp {rp(c.total)} {p.sample ? "· proyek contoh" : ""} {p.info.lokasi ? `· ${p.info.lokasi}` : ""}
              </span>
            </button>
            {!p.sample && id !== "P-KOSONG" && (
              <button className="xbtn" title="Hapus proyek ini dari browser" onClick={() => openDialog({ title: "Hapus Proyek", message: `Proyek "${p.info.name}" akan dihapus dari penyimpanan lokal.`, danger: true, okLabel: "Hapus", onOk: () => deleteProject(id) })}>
                <X />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

const FILE_CMDS = ["file.new", "file.duplicate", "file.save", "file.export", "file.import", "file.close", "-", "lap.csv", "lap.print", "-", "help.open", "file.reset"];
function FileMenu() {
  const open = useStore(appStore, (s) => s.file);
  useStore(projectStore, (s) => s.activeId);
  if (!open) return null;
  const close = () => appStore.set({ file: false });
  return (
    <div className="dlg-back file" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="filemenu">
        <div className="fm-col">
          <div className="fm-h">Berkas</div>
          {FILE_CMDS.map((id, i) => {
            const c = CMD.get(id);
            if (!c) return <div key={i} className="mi-sep" />;
            return (
              <button
                key={id}
                className="mi"
                data-cmd={id}
                disabled={c.enabled ? !c.enabled() : false}
                onClick={() => {
                  close();
                  c.run();
                }}
              >
                <span className="mi-ico">
                  <c.icon />
                </span>
                <span className="mi-l">{c.title}</span>
                {c.keys && <kbd>{c.keys}</kbd>}
              </button>
            );
          })}
        </div>
        <div className="fm-col wide">
          <div className="fm-h">Proyek di browser ini</div>
          <ProjectList onPick={close} />
          <div className="muted small">Proyek tersimpan lokal di browser ini (localStorage) — periksa indikator simpan; bila gagal/kuota penuh, gunakan Ekspor Proyek (JSON) sebagai cadangan berkas offline dan Impor Proyek untuk memulihkannya. Pada versi desktop, proyek berupa berkas di disk.</div>
        </div>
      </div>
    </div>
  );
}

function StartScreen() {
  return (
    <div className="start">
      <div className="start-box">
        <div className="start-h">
          <span className="dot" />
          <b>TITIK RANCANG</b> Estimator NEXT
        </div>
        <div className="start-cols">
          <div>
            <div className="fm-h">Mulai</div>
            <button className="btn primary big" data-act="start-new" onClick={newProjectDialog}>
              <FilePlus2 /> Proyek Baru…
            </button>
            <button className="btn big" onClick={() => openProject(SAMPLE_ID)}>
              <FolderOpen /> Buka proyek contoh
            </button>
            <button className="btn big" onClick={() => openProject("P-KOSONG")}>
              <Table2 /> Buka proyek kosong
            </button>
            <p className="muted small">Proyek baru langsung dibuka pada lembar RAB. Model BIM tidak wajib.</p>
          </div>
          <div className="wide">
            <div className="fm-h">Proyek</div>
            <ProjectList />
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyDock() {
  return (
    <div className="empty fill">
      <div className="empty-t">Semua panel sedang tertutup</div>
      <div className="empty-b">
        Tidak ada data yang hilang — panel hanya tampilan.
        <div className="acts">
          <button className="btn primary" onClick={() => openPanel("doc.rab")}>
            <Table2 /> Buka RAB
          </button>
          <button className="btn" onClick={resetWorkspace}>
            <RotateCcw /> Reset workspace
          </button>
        </div>
      </div>
    </div>
  );
}

function HintBar() {
  return (
    <div className="hintbar">
      <Info />
      <span>
        <b>Proyek contoh</b> terbuka pada workspace Estimasi. Klik sebuah pekerjaan — <b>Detail AHSP</b> dan <b>Rincian Volume</b> di bawah ikut berganti. Seret tab untuk menata panel; Navigator, Database dan Properties tersimpan di tepi kiri/kanan.
      </span>
      <button data-act="hint-new" onClick={newProjectDialog}>
        Proyek baru
      </button>
      <button onClick={() => openProject("P-KOSONG")}>Coba proyek kosong</button>
      <button onClick={() => openPanel("doc.bantuan")}>Panduan</button>
      <button className="x" title="Tutup petunjuk ini" onClick={() => layoutStore.set({ hint: false })}>
        <X />
      </button>
    </div>
  );
}

export default function AppShell() {
  const p = useProject();
  const hint = useStore(layoutStore, (s) => s.hint);
  const wsId = useStore(layoutStore, (s) => s.ws);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const st = appStore.get();
      if (st.dialog || st.palette) return;
      const parts: string[] = [];
      if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
      if (e.altKey) parts.push("Alt");
      if (e.shiftKey) parts.push("Shift");
      const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (k === "Control" || k === "Alt" || k === "Shift" || k === "Meta") return;
      const combo = [...parts, k].join("+");
      if (k === "Escape") {
        if (st.file) appStore.set({ file: false });
        return;
      }
      if (combo === "Alt+Q") {
        e.preventDefault();
        appStore.set({ palette: true });
        return;
      }
      const t = e.target as HTMLElement | null;
      const inField = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (inField && ((!e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d+$/.test(k)) || NATIVE_IN_FIELD.has(combo))) return;
      const cmd = KEYMAP.get(combo);
      if (!cmd) return;
      e.preventDefault();
      if (!cmd.enabled || cmd.enabled()) cmd.run();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    document.title = p ? `${p.info.name} — Titik Rancang Estimator NEXT` : "Titik Rancang Estimator NEXT";
  }, [p]);
  // Bangku simpan / peringatan sebelum tutup saat ada perubahan
  useEffect(() => {
    const on = (e: BeforeUnloadEvent) => {
      const s = projectStore.get();
      const dirty = s.activeId ? (s.dirty[s.activeId] ?? 0) : 0;
      // Listener flush pada store terdaftar lebih dulu, jadi status di sini sudah
      // mencerminkan percobaan penulisan terakhir pada beforeunload ini.
      const persist = projectStore.persistState();
      if (persist.status === "failed") {
        e.preventDefault();
        e.returnValue = "Penyimpanan browser gagal — perubahan belum aman. Ekspor proyek (JSON) sebagai cadangan sebelum menutup.";
        return e.returnValue;
      }
      if (dirty > 0 || persist.status === "pending") {
        e.preventDefault();
        e.returnValue = "Ada perubahan yang belum ditandai tersimpan.";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", on);
    return () => window.removeEventListener("beforeunload", on);
  }, []);
  // Penghitung benchmark tanpa mengganggu operasi normal: buka dengan ?bench=N
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("bench"));
    if (!n || !Number.isFinite(n)) return;
    setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("load") === "1") loadBenchProject(n);
      const r = runBench(n);
      const div = document.createElement("div");
      div.id = "bench-report";
      div.style.display = "none";
      div.dataset.items = String(r.items);
      div.dataset.build = String(r.buildMs);
      div.dataset.first = String(r.firstComputeMs);
      div.dataset.recompute = String(r.recomputeMs);
      div.dataset.kb = String(r.sizeKB);
      document.body.appendChild(div);
    }, 80);
  }, []);
  // Impor berkas proyek simulasi (dipicu dari File › Impor Proyek)
  useEffect(() => {
    const input = document.getElementById("tr-import-file") as HTMLInputElement | null;
    if (!input) return;
    const on = async () => {
      const f = input.files?.[0];
      input.value = "";
      if (!f) return;
      const res = await importProjectFile(f);
      const { toast } = await import("@/state/app");
      toast(res.ok ? res.message : `Impor gagal: ${res.message}`);
      if (res.ok) openPanel("doc.rab");
    };
    input.addEventListener("change", on);
    return () => input.removeEventListener("change", on);
  }, []);
  void getLayout;
  return (
    <div className="app" onContextMenu={(e) => !(e.target as HTMLElement).closest("input, textarea") && e.preventDefault()}>
      <TitleBar />
      <Ribbon />
      {p && hint && p.sample && wsId === "estimasi" && <HintBar />}
      <div className="work">{p ? <DockView render={renderPanel} empty={<EmptyDock />} /> : <StartScreen />}</div>
      <StatusBar />
      <FileMenu />
      <ContextMenu />
      <Dialog />
      <Palette />
      <PasteReview />
      <FindReplace />
      <input id="tr-import-file" type="file" accept=".json,application/json" hidden />
    </div>
  );
}
export const PANEL_COUNT = PANELS.length;
