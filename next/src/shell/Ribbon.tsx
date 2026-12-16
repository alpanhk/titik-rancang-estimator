"use client";
// Ribbon bertab yang ringkas. Isi tab hanya merujuk id perintah pada Command Registry.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronsRight, ChevronUp } from "lucide-react";
import { cls } from "@/core/cls";
import { useStore } from "@/core/store";
import { CMD } from "@/registry/commands";
import { PANEL_MAP } from "@/registry/meta";
import { appStore, openMenu, type MenuItem } from "@/state/app";
import { layoutStore } from "@/state/layout";
import { projectStore } from "@/state/project";
import { uiStore } from "@/state/ui";

type Col = string | string[];
interface RGroup {
  label: string;
  cols: Col[];
}
interface RTab {
  id: string;
  label: string;
  groups: RGroup[];
  ctx?: boolean;
}

// Keputusan desain: 11 tab usulan diringkas menjadi 6 tab + tab kontekstual, karena RAB, Analisa Harga, Volume dan
// Database bekerja pada konteks pekerjaan yang sama (panel), bukan halaman terpisah.
const TABS: RTab[] = [
  {
    id: "beranda",
    label: "Beranda",
    groups: [
      { label: "Susun RAB", cols: ["rab.addItem", ["rab.addBab", "rab.addSub", "rab.delete"], ["rab.up", "rab.down", "rab.paste"], ["rab.outdent", "rab.indent", "rab.find"]] },
      { label: "Baris", cols: [["rab.expandAll", "rab.collapseAll", "rab.goto"]] },
      { label: "Rincian pekerjaan aktif", cols: ["open:tool.ahsp", "open:tool.vol", ["open:tool.props", "open:tool.note", "open:tool.valid"]] },
      { label: "Dokumen", cols: ["open:doc.rab", ["open:doc.ahsp", "open:doc.rekap", "open:tool.db"]] },
      { label: "Ruang kerja", cols: ["ws.menu", ["view.max", "view.panels", "ws.reset"]] },
    ],
  },
  {
    id: "estimasi",
    label: "Estimasi",
    groups: [
      { label: "Dokumen", cols: ["open:doc.rab", "open:doc.ahsp", "open:doc.rekap"] },
      { label: "Harga", cols: ["open:doc.database", "open:tool.ahsp", ["open:tool.props", "open:tool.resources", "open:tool.info"]] },
      { label: "Volume", cols: ["open:tool.vol", "open:tool.calc", ["open:tool.bbs", "vol.addRow"]] },
      { label: "Periksa", cols: ["open:tool.valid", ["open:tool.note", "open:tool.hist", "ctx.lock"]] },
      { label: "Proyek", cols: ["open:tool.nav"] },
    ],
  },
  {
    id: "bim",
    label: "BIM",
    groups: [
      { label: "Model & QTO (opsional)", cols: ["open:doc.bim", "open:tool.bim", ["open:tool.els", "open:tool.elprop", "open:tool.rules"]] },
      { label: "Sumber model", cols: [["bim.sync", "bim.ifc", "bim.link"]] },
      { label: "Tampilan model", cols: [["bim.rotL", "bim.rotR", "bim.iso"]] },
      { label: "Ruang kerja", cols: ["ws.bim", "bim.closeAll"] },
    ],
  },
  {
    id: "jadwal",
    label: "Jadwal & Kontrol",
    groups: [
      { label: "Perencanaan", cols: ["open:doc.jadwal", "open:doc.planning", ["open:tool.tl", "tl.play", "jadwal.kurva"]] },
      { label: "Pengendalian", cols: ["open:doc.commercial", "open:doc.kontrol", ["open:tool.cost", "open:tool.resources"]] },
      { label: "4D", cols: [["tl.model", "open:tool.bim", "open:tool.els"]] },
      { label: "Ruang kerja", cols: ["ws.plan"] },
    ],
  },
  {
    id: "laporan",
    label: "Laporan",
    groups: [
      { label: "Jenis laporan", cols: ["lap.rab", "lap.rekap", ["lap.ahsp", "lap.vol", "lap.need"]] },
      { label: "Keluaran", cols: ["lap.print", "lap.csv"] },
      { label: "Pengaturan", cols: [["open:tool.lap", "open:doc.data", "open:doc.laporan"]] },
      { label: "Ruang kerja", cols: ["ws.lapor"] },
    ],
  },
  {
    id: "tampilan",
    label: "Tampilan",
    groups: [
      { label: "Workspace", cols: ["ws.estimasi", ["ws.analisa", "ws.qto", "ws.bim"], ["ws.plan", "ws.lapor", "ws.menu"]] },
      { label: "Workspace saya", cols: ["ws.saveAs", ["ws.save", "ws.rename", "ws.delete"]] },
      { label: "Layout", cols: ["ws.reset", ["ws.prev", "ws.lock", "ws.rescue"]] },
      { label: "Jendela", cols: ["view.panels", ["view.max", "view.ribbon", "view.palette"]] },
      { label: "Bantuan", cols: ["help.open", ["file.reset"]] },
    ],
  },
  {
    id: "ctx.model",
    label: "Alat Model",
    ctx: true,
    groups: [
      { label: "Tampilan", cols: [["bim.rotL", "bim.rotR", "bim.iso"]] },
      { label: "Panel model", cols: ["open:tool.els", "open:tool.elprop", "open:tool.rules"] },
      { label: "Konteks", cols: ["ctx.lock", "tl.model"] },
    ],
  },
  {
    id: "ctx.jadwal",
    label: "Alat Jadwal",
    ctx: true,
    groups: [
      { label: "Simulasi", cols: ["tl.play", ["tl.model", "jadwal.kurva", "open:tool.tl"]] },
      { label: "Panel", cols: ["open:tool.cost", "open:doc.kontrol", "open:tool.bim"] },
      { label: "Konteks", cols: ["ctx.lock"] },
    ],
  },
  {
    id: "ctx.laporan",
    label: "Alat Laporan",
    ctx: true,
    groups: [
      { label: "Keluaran", cols: ["lap.print", "lap.csv"] },
      { label: "Jenis", cols: [["lap.rab", "lap.rekap", "lap.ahsp"], ["lap.vol", "lap.need", "open:tool.lap"]] },
    ],
  },
  {
    id: "ctx.volume",
    label: "Alat Volume",
    ctx: true,
    groups: [
      { label: "Rincian", cols: ["vol.addRow", "open:tool.calc"] },
      { label: "Konteks", cols: ["ctx.lock", "rab.goto"] },
    ],
  },
];

const below = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.bottom + 2 };
};

function RButton({ id, large, onRun }: { id: string; large?: boolean; onRun: () => void }) {
  const c = CMD.get(id);
  if (!c) return null;
  const en = c.enabled ? c.enabled() : true;
  const on = c.checked ? c.checked() : false;
  const I = c.icon;
  return (
    <button
      className={cls("rbtn", large ? "lg" : "sm", on && "on")}
      disabled={!en}
      data-cmd={id}
      title={`${c.title}${c.keys ? ` (${c.keys})` : ""}${c.tip ? `\n${c.tip}` : ""}`}
      onClick={(e) => {
        if (c.menu) openMenu(below(e.currentTarget), c.menu());
        else {
          c.run();
          onRun();
        }
      }}
    >
      <I className="main" />
      <span>
        {c.short ?? c.title}
        {c.menu && <ChevronDown className="caret" />}
      </span>
    </button>
  );
}

function Group({ g, onRun }: { g: RGroup; onRun: () => void }) {
  return (
    <div className="rg">
      <div className="rg-cols">
        {g.cols.map((col, i) =>
          typeof col === "string" ? (
            <RButton key={i} id={col} large onRun={onRun} />
          ) : (
            <div key={i} className="rcol">
              {col.map((id) => (
                <RButton key={id} id={id} onRun={onRun} />
              ))}
            </div>
          ),
        )}
      </div>
      <div className="rg-l">{g.label}</div>
    </div>
  );
}

function RibbonBody({ tab, floating, onRun }: { tab: RTab; floating: boolean; onRun: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const meas = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(tab.groups.length);
  useLayoutEffect(() => {
    const el = ref.current;
    const me = meas.current;
    if (!el || !me) return;
    const calc = () => {
      const avail = el.clientWidth - 10;
      const ws = Array.from(me.children).map((x) => (x as HTMLElement).offsetWidth);
      if (ws.reduce((a, b) => a + b, 0) <= avail) return setVisible(ws.length);
      let sum = 0;
      let n = 0;
      for (; n < ws.length; n++) {
        if (sum + ws[n] > avail - 40) break;
        sum += ws[n];
      }
      setVisible(n);
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab.id]);
  const hidden = tab.groups.slice(visible);
  const overflowMenu = (): MenuItem[] =>
    hidden.flatMap((g) => [
      { head: g.label } as MenuItem,
      ...g.cols.flat().flatMap((id): MenuItem[] => {
        const c = CMD.get(id);
        if (!c) return [];
        if (c.menu) return c.menu();
        return [{ label: c.title, icon: c.icon, keys: c.keys, disabled: c.enabled ? !c.enabled() : false, checked: c.checked ? c.checked() : false, run: c.run }];
      }),
    ]);
  return (
    <div className={cls("rb-body", floating && "floating")} ref={ref}>
      <div className="rb-measure" ref={meas} aria-hidden>
        {tab.groups.map((g) => (
          <Group key={g.label} g={g} onRun={() => undefined} />
        ))}
      </div>
      {tab.groups.slice(0, visible).map((g) => (
        <Group key={g.label} g={g} onRun={onRun} />
      ))}
      {hidden.length > 0 && (
        <button className="rb-more" data-act="ribbon-more" title={`Perintah lainnya: ${hidden.map((g) => g.label).join(", ")}`} onClick={(e) => openMenu(below(e.currentTarget), overflowMenu())}>
          <ChevronsRight />
          <span>Lainnya</span>
        </button>
      )}
    </div>
  );
}

export function Ribbon() {
  const ls = useStore(layoutStore, (s) => s);
  useStore(projectStore, (s) => s);
  useStore(uiStore, (s) => s.v);
  const [peek, setPeek] = useState(false);
  const ctxId = ls.focus ? PANEL_MAP.get(ls.focus)?.ctx : undefined;
  const tabs = TABS.filter((t) => !t.ctx || t.id === ctxId);
  const cur = tabs.find((t) => t.id === ls.ribbonTab) ?? tabs[0];
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!peek) return;
    const on = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!wrap.current?.contains(t) && !t?.closest?.(".ctx-menu")) setPeek(false);
    };
    window.addEventListener("pointerdown", on, true);
    return () => window.removeEventListener("pointerdown", on, true);
  }, [peek]);
  const toggle = () => layoutStore.set({ ribbonCollapsed: !ls.ribbonCollapsed });
  return (
    <div className="ribbon" ref={wrap}>
      <div className="rb-tabs">
        <button className="rb-file" data-act="file" title="Proyek baru, buka, simpan, ekspor, reset simulasi" onClick={() => appStore.set({ file: !appStore.get().file })}>
          File
        </button>
        {tabs.map((t) => (
          <button
            key={t.id}
            className={cls("rb-tab", t.id === cur.id && (!ls.ribbonCollapsed || peek) && "on", t.ctx && "ctx")}
            data-rtab={t.id}
            title={t.ctx ? "Tab kontekstual — muncul sesuai panel yang sedang aktif" : "Klik ganda untuk menciutkan / menampilkan ribbon"}
            onClick={() => {
              if (ls.ribbonCollapsed) setPeek(!(peek && t.id === cur.id));
              layoutStore.set({ ribbonTab: t.id });
            }}
            onDoubleClick={toggle}
          >
            {t.label}
          </button>
        ))}
        <span className="grow" />
        <button className="rb-col" data-act="ribbon-collapse" title={ls.ribbonCollapsed ? "Tampilkan ribbon (Ctrl+F1)" : "Ciutkan ribbon (Ctrl+F1)"} onClick={toggle}>
          {ls.ribbonCollapsed ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      {(!ls.ribbonCollapsed || peek) && <RibbonBody key={cur.id} tab={cur} floating={ls.ribbonCollapsed} onRun={() => setPeek(false)} />}
    </div>
  );
}
