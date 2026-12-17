// WORKSPACE PRESETS — hanya konfigurasi layout. Tidak menyentuh data proyek.
import { emptyLayout, mkGroup, mkSplit, type AutoHide, type Layout, type LayoutNode } from "./model";

const g = (...tabs: string[]) => mkGroup(tabs);
const row = (sizes: number[], ...c: LayoutNode[]) => mkSplit("row", sizes, ...c);
const col = (sizes: number[], ...c: LayoutNode[]) => mkSplit("col", sizes, ...c);
const L = (root: LayoutNode, autohide: AutoHide[] = []): Layout => ({ ...emptyLayout(), root, autohide });

export interface Preset {
  id: string;
  name: string;
  desc: string;
  build: () => Layout;
}

export const PRESETS: Preset[] = [
  {
    id: "estimasi",
    name: "Estimasi",
    desc: "RAB seluas mungkin, rincian di bawah, tanpa BIM",
    build: () =>
      L(col([76, 24], g("doc.rab"), g("tool.ahsp", "tool.vol", "tool.valid", "tool.note")), [
        { panel: "tool.nav", side: "left", size: 280 },
        { panel: "tool.db", side: "left", size: 380 },
        { panel: "tool.props", side: "right", size: 300 },
      ]),
  },
  {
    id: "analisa",
    name: "Analisa Harga",
    desc: "RAB berdampingan dengan rincian AHSP dan harga dasar",
    build: () => L(row([38, 41, 21], g("doc.rab"), g("doc.ahsp"), col([58, 42], g("tool.db", "tool.resources"), g("tool.props")))),
  },
  {
    id: "qto",
    name: "Quantity Takeoff",
    desc: "Struktur pekerjaan, rincian volume, kalkulator bergambar",
    build: () => L(row([19, 50, 31], g("tool.nav"), col([50, 50], g("doc.rab"), g("tool.vol", "tool.bbs", "tool.resources", "tool.note")), col([62, 38], g("tool.calc"), g("tool.props")))),
  },
  {
    id: "bim",
    name: "BIM Quantity",
    desc: "RAB 61% · model 39% · rincian di bawah",
    build: () => L(row([61, 39], col([62, 38], g("doc.rab", "doc.bim"), g("tool.vol", "tool.ahsp", "tool.rules", "tool.chart")), col([58, 42], g("tool.bim"), g("tool.els", "tool.elprop")))),
  },
  {
    id: "plan",
    name: "Planning & Control",
    desc: "Jadwal, progres, biaya, model dan timeline 4D",
    build: () =>
      L(row([58, 42], col([64, 36], g("doc.jadwal", "doc.planning", "doc.commercial", "doc.kontrol", "doc.rab"), g("tool.cost", "tool.els")), col([66, 34], g("tool.bim"), g("tool.tl"))), [
        { panel: "tool.nav", side: "left", size: 290 },
      ]),
  },
  {
    id: "lapor",
    name: "Reporting",
    desc: "Navigator laporan, pratinjau cetak, rekap, info proyek",
    build: () => L(row([20, 56, 24], g("tool.lap"), g("doc.laporan", "doc.rekap", "doc.data"), g("tool.info"))),
  },
];

export const PRESET_MAP = new Map(PRESETS.map((p) => [p.id, p]));
