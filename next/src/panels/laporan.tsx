"use client";
// Pelaporan: pratinjau cetak, parameter laporan, dan dokumen Bantuan.
import { Download, Printer } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp, terbilang } from "@/core/format";
import { usePersistScroll } from "@/core/store";
import { useVersionedSummary } from "@/adapters/compute";
import { activities, ancestors, ohpPct, resourceNeeds } from "@/domain/compute";
import { REPORT_BUILDERS, REPORT60_META, ctxOf60, reportIdOf, reportKeyOf } from "@/domain/reports";
import { cellVal, type Cell, type Column, type ReportDoc } from "@/domain/reports/contract";
import type { Project } from "@/domain/types";
import { bbsLength, bbsTotal, bbsWeight, cashFlow, criticalPath, earnedValue, fmtDate, weekDate } from "@/domain/integration";
import { VOL_KINDS, volRowValue } from "@/domain/volume";
import { COMMANDS, runCmd } from "@/registry/commands";
import { PANELS } from "@/registry/meta";
import { openPanel } from "@/state/layout";
import { useComputed, useProject } from "@/state/project";
import { useSel, useUi } from "@/state/ui";
import { SimTag, type PanelProps } from "./common";
import { AhspTable, exprWith } from "./estimasi";

/** Daftar pemilih Laporan yang sama, kini 60 ID terikat Dokumen60 (kunci lama dipertahankan pada 8 jenis lama). */
const TYPES: [string, string, string][] = REPORT60_META.map((m) => [reportKeyOf(m.id), m.title, `${m.id} · ${m.phase}`]);

const fmtCell60 = (cell: Cell, kind?: Column["kind"]): string => {
  const v = cellVal(cell);
  if (v === null) return "—";
  if (typeof v !== "number") return String(v);
  if (kind === "pct") return `${fmt(v, 2)}%`;
  if (kind === "money" || kind === "num") return fmt(v, 2);
  return String(v);
};

/** Render generik dokumen builder 60 (seksi tabel + penahan final + jejak sumber + tanda tangan dari data proyek). */
function Report60View({ doc, p }: { doc: ReportDoc; p: Project }) {
  return (
    <>
      {doc.blockers.length > 0 && (
        <div className="notice bad" data-report-blocked role="alert">
          Final ditahan — {doc.blockers.join(" ")}
        </div>
      )}
      {doc.sections.map((sec, si) => (
        <div className="blk" key={si}>
          {sec.title && <h3>{sec.title}</h3>}
          {sec.note && <p className="muted">{sec.note}</p>}
          <table>
            <thead>
              {si === 0 && <KopRow cols={Math.max(1, sec.columns.length)} title={doc.title} p={p} />}
              <tr>
                {sec.columns.map((col, ci) => (
                  <th key={ci} className={col.kind && col.kind !== "text" ? "num" : undefined} style={col.width ? { width: col.width } : undefined}>
                    {col.label}
                    {col.unit ? ` (${col.unit})` : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sec.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => (
                    <td key={ci} className={sec.columns[ci]?.kind && sec.columns[ci]?.kind !== "text" ? "num" : undefined}>
                      {fmtCell60(cell, sec.columns[ci]?.kind)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {sec.foot && sec.foot.length > 0 && (
              <tfoot>
                {sec.foot.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((cell, ci) => (
                      <td key={ci} className={sec.columns[ci]?.kind && sec.columns[ci]?.kind !== "text" ? "num" : undefined}>
                        {fmtCell60(cell, sec.columns[ci]?.kind)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tfoot>
            )}
          </table>
        </div>
      ))}
      {doc.terbilang != null && (
        <p>
          <b>Terbilang:</b> {terbilang(doc.terbilang)}
        </p>
      )}
      {doc.traces.map((t, i) => (
        <p key={i} className="muted">
          {t}
        </p>
      ))}
      {doc.signRole && (
        <p>
          {doc.signRole},
          <br />
          <br />
          <br />
          {p.info.pemilik || "—"}
        </p>
      )}
    </>
  );
}

/** Kop sebagai baris pertama <thead>: browser mengulang thead di setiap halaman cetak,
 *  sehingga kop ikut berulang (PRINT_CSS table-header-group). Di layar tampil sama seperti kop lama. */
function KopRow({ cols, title, p }: { cols: number; title: string; p: Project }) {
  return (
    <tr className="koprow">
      <td colSpan={cols}>
        <div className="kop">
          <div>
            <h1>{title.toUpperCase()}</h1>
            <h2>{p.info.name}</h2>
          </div>
          <div className="meta">
            Lokasi: {p.info.lokasi || "—"}
            <br />
            Tahun anggaran: {p.info.tahun}
            <br />
            Sumber harga: {p.info.sumberHarga}
            {p.info.pemilik && (
              <>
                <br />
                Pemilik / pengguna jasa: {p.info.pemilik}
              </>
            )}
            {p.info.acuan && (
              <>
                <br />
                Acuan: {p.info.acuan}
              </>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

export function LaporanDoc(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const [type] = useUi("lap.type", "rab");
  const [depth] = useUi("lap.depth", 3);
  const [harga] = useUi("lap.harga", true);
  const ref = usePersistScroll(`lap:${type}`);
  const ver = useVersionedSummary(p);
  if (!p || !c) return null;
  const effId = reportIdOf(type);
  const title = type === "need" ? "Kebutuhan Sumber Daya" : (REPORT60_META.find((m) => m.id === effId)?.title ?? "");
  const sum = ver.status === "ok" ? ver.summary : null;
  const verMsg = ver.status === "rejected" || ver.status === "unavailable" || ver.status === "error" ? ver.message : "";
  const canonById = ver.status === "ok" ? new Map(ver.response.rows.map((r) => [r.id, r])) : null;
  const ppn = sum?.pajak ?? 0;
  const pc = ohpPct(p);
  const finalErrs = c.issues.filter((i) => i.sev === "error");
  let body = null;
  if (effId === "01") {
    const rows = c.rows.filter((r) => (r.type === "group" ? r.level < depth : depth >= 3));
    body = (
      <table>
        <thead>
          <KopRow cols={harga ? 6 : 5} title={title} p={p} />
          <tr>
            <th style={{ width: 54 }}>No</th>
            <th>Uraian Pekerjaan</th>
            <th style={{ width: 40 }}>Sat</th>
            <th className="num" style={{ width: 80 }}>Volume</th>
            {harga && <th className="num" style={{ width: 110 }}>Harga Satuan (Rp)</th>}
            <th className="num" style={{ width: 124 }}>Jumlah Harga (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.type === "group" ? `g${Math.min(r.level, 1)}` : ""}>
              <td>{r.no}</td>
              <td style={{ paddingLeft: 6 + r.level * 10 }}>{r.name}</td>
              <td>{r.unit}</td>
              <td className="num">{r.type === "item" ? (canonById ? fmt(canonById.get(r.id)?.qty ?? r.volume, 2) : "—") : ""}</td>
              {harga && <td className="num">{r.type === "item" ? (canonById ? fmt(canonById.get(r.id)?.hsp ?? r.price, 2) : "—") : ""}</td>}
              <td className="num">{canonById ? fmt(canonById.get(r.id)?.amount ?? r.total, 2) : "—"}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={harga ? 5 : 4}>Jumlah (sebelum pajak)</td>
            <td className="num">{sum ? fmt(sum.a, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Pekerjaan tidak dikenakan pajak (NONPPN Item.source)</td>
            <td className="num">{sum ? fmt(sum.x, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Dasar pengenaan pajak (A − NONPPN Item.source)</td>
            <td className="num">{sum ? fmt(sum.dpp, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>PPN {fmt(sum?.ppnRate ?? 0, 0)}%</td>
            <td className="num">{sum ? fmt(ppn, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Total akhir</td>
            <td className="num">{sum ? fmt(sum.totalAkhir, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Dibulatkan</td>
            <td className="num">{sum ? fmt(sum.bulat, 2) : "—"}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Pembulatan (koreksi)</td>
            <td className="num">{sum ? fmt(sum.pembulatan, 2) : "—"}</td>
          </tr>
        </tfoot>
      </table>
    );
  } else if (effId === "02") {
    const bulat = sum?.bulat ?? 0;
    body = (
      <>
        <table>
          <thead>
            <KopRow cols={4} title={title} p={p} />
            <tr>
              <th style={{ width: 54 }}>No</th>
              <th>Uraian Pekerjaan</th>
              <th className="num" style={{ width: 150 }}>Jumlah Harga (Rp)</th>
              <th className="num" style={{ width: 70 }}>Bobot (%)</th>
            </tr>
          </thead>
          <tbody>
            {c.rows
              .filter((r) => r.level === 0)
              .map((r) => (
                <tr key={r.id}>
                  <td>{r.type === "group" ? r.no : "—"}</td>
                  <td>{r.name}</td>
                  <td className="num">{canonById ? fmt(canonById.get(r.id)?.amount ?? r.total, 2) : "—"}</td>
                  <td className="num">{canonById && sum && sum.direct ? fmt(((canonById.get(r.id)?.amount ?? r.total) / sum.direct) * 100, 2) : "—"}</td>
                </tr>
              ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>A. Jumlah (sebelum pajak)</td>
              <td className="num">{sum ? fmt(sum.a, 2) : "—"}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>B. Dasar pengenaan pajak</td>
              <td className="num">{sum ? fmt(sum.dpp, 2) : "—"}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>C. PPN {fmt(sum?.ppnRate ?? 0, 0)}%</td>
              <td className="num">{sum ? fmt(ppn, 2) : "—"}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>D. Total akhir</td>
              <td className="num">{sum ? fmt(sum.totalAkhir, 2) : "—"}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>E. Dibulatkan</td>
              <td className="num">{sum ? fmt(bulat, 2) : "—"}</td>
              <td />
            </tr>
          </tfoot>
        </table>
        <p>
          <b>Terbilang:</b> {sum ? terbilang(bulat) : "—"}
        </p>
      </>
    );
  } else if (effId === "04") {
    const codes = [...new Set(c.rows.filter((r) => r.ahsp).map((r) => r.ahsp))].sort();
    body = codes.length ? (
      codes.map((code, i) => (
        <div key={code} className="blk">
          <h3>
            {code} — {c.rows.find((r) => r.ahsp === code)?.name.replace(/ Lantai \d.*$/, "")}
          </h3>
          <AhspTable code={code} pct={pc} firstHeadRow={i === 0 ? <KopRow cols={6} title={title} p={p} /> : undefined} />
        </div>
      ))
    ) : (
      <table><thead><KopRow cols={1} title={title} p={p} /></thead><tbody><tr><td>Belum ada pekerjaan yang memakai AHSP.</td></tr></tbody></table>
    );
  } else if (effId === "08") {
    const top = sel ? (ancestors(c, sel)[0] ?? c.byId.get(sel)) : c.rows.find((r) => r.level === 0);
    const items = top ? c.rows.filter((r, i) => r.type === "item" && i > top.idx && (ancestors(c, r.id)[0]?.id === top.id || r.id === top.id)) : [];
    body = (
      <>
        <p>
          Bab aktif: <b>{top ? `${top.no} ${top.name}` : "—"}</b> (pilih pekerjaan lain di RAB untuk berganti bab)
        </p>
        <table>
          <thead>
            <KopRow cols={5} title={title} p={p} />
            <tr>
              <th style={{ width: 54 }}>No</th>
              <th>Uraian / keterangan</th>
              <th>Perhitungan</th>
              <th className="num" style={{ width: 90 }}>Hasil</th>
              <th style={{ width: 40 }}>Sat</th>
            </tr>
          </thead>
          <tbody>
            {items.flatMap((r) => [
              <tr key={r.id} className="g1">
                <td>{r.path}</td>
                <td colSpan={2}>{r.name}</td>
                <td className="num">{fmt(r.volume, 3)}</td>
                <td>{r.unit}</td>
              </tr>,
              ...(r.item.vol ?? []).map((v) => (
                <tr key={v.id}>
                  <td />
                  <td>{v.ket || VOL_KINDS[v.kind].label}</td>
                  <td>{exprWith(v)}</td>
                  <td className="num">{fmt(volRowValue(v), 3)}</td>
                  <td />
                </tr>
              )),
            ])}
          </tbody>
        </table>
      </>
    );
  } else if (effId === "18") {
    body = <table><thead><KopRow cols={7} title={title} p={p} /><tr><th>Pekerjaan</th><th>Mark</th><th>Ø</th><th>Bentuk</th><th className="num">Panjang/btg</th><th className="num">Jumlah</th><th className="num">Berat (kg)</th></tr></thead><tbody>
      {(p.bbs??[]).map(r=><tr key={r.id}><td>{c.byId.get(r.itemId)?.name}</td><td>{r.mark}</td><td>{r.diameter}</td><td>{r.shape}</td><td className="num">{fmt(bbsLength(r),2)}</td><td className="num">{r.qty}</td><td className="num">{fmt(bbsWeight(r),2)}</td></tr>)}
    </tbody><tfoot><tr><td colSpan={6}>Total</td><td className="num">{fmt(bbsTotal(p.bbs??[]),2)} kg</td></tr></tfoot></table>;
  } else if (effId === "44") {
    const cpm=criticalPath(p);
    body=<table><thead><KopRow cols={8} title={title} p={p} /><tr><th>WBS</th><th>Aktivitas</th><th>Mulai</th><th>Selesai</th><th className="num">Durasi</th><th className="num">Float</th><th>Kritis</th><th className="num">Progres</th></tr></thead><tbody>
      {activities(p).filter(a=>!a.summary).map(a=><tr key={a.id}><td>{a.row.no}</td><td>{a.row.name}</td><td>{fmtDate(weekDate(p,a.start))}</td><td>{fmtDate(weekDate(p,a.end,true))}</td><td className="num">{fmt(a.end-a.start,1)} mg</td><td className="num">{fmt(cpm.nodes.get(a.id)?.float??0,1)}</td><td>{cpm.nodes.get(a.id)?.critical?"Ya":""}</td><td className="num">{fmt(a.prog,0)}%</td></tr>)}
    </tbody></table>;
  } else if (effId === "47") {
    const ev=earnedValue(p);
    body=<><table><thead><KopRow cols={2} title={title} p={p} /></thead><tbody>{[["BAC (RAP)",rp(ev.bac)],["Planned Value",rp(ev.pv)],["Earned Value",rp(ev.ev)],["Actual Cost",rp(ev.ac)],["CPI",fmt(ev.cpi,3)],["SPI",fmt(ev.spi,3)],["Estimate at Completion",rp(ev.eac)],["Estimate to Complete",rp(ev.etc)],["Forecast durasi",`${fmt(ev.forecastWeeks,1)} minggu`]].map(([k,v])=><tr key={k}><td>{k}</td><td className="num"><b>{v}</b></td></tr>)}</tbody></table>
    <h3>Cash flow mingguan</h3><table><thead><tr><th>Minggu</th><th className="num">Rencana</th><th className="num">Aktual</th><th className="num">Tagihan</th><th className="num">Dibayar</th><th className="num">Kumulatif</th></tr></thead><tbody>{cashFlow(p).map(w=><tr key={w.week}><td>{w.week+1}</td><td className="num">{rp(w.planned)}</td><td className="num">{rp(w.actual)}</td><td className="num">{rp(w.billing)}</td><td className="num">{rp(w.payment)}</td><td className="num">{rp(w.cumulative)}</td></tr>)}</tbody></table></>;
  } else if (type !== "need" && REPORT_BUILDERS[effId]) {
    const doc60 = REPORT_BUILDERS[effId](ctxOf60(p, c));
    body = <Report60View doc={doc60} p={p} />;
  } else {
    const needs = resourceNeeds(p);
    const sec = (k: string, l: string) => {
      const ls = needs.filter((n) => n.r.kind === k);
      return [
        <tr key={k} className="g0">
          <td colSpan={5}>{l}</td>
          <td className="num">{fmt(ls.reduce((s, n) => s + n.amount, 0), 2)}</td>
        </tr>,
        ...ls.map((n) => (
          <tr key={n.r.id}>
            <td>{n.r.id}</td>
            <td>{n.r.name}</td>
            <td>{n.r.unit}</td>
            <td className="num">{fmt(n.qty, 2)}</td>
            <td className="num">{fmt(n.qty?n.amount/n.qty:0, 0)}</td>
            <td className="num">{fmt(n.amount, 2)}</td>
          </tr>
        )),
      ];
    };
    body = (
      <table>
        <thead>
          <KopRow cols={6} title={title} p={p} />
          <tr>
            <th style={{ width: 46 }}>Kode</th>
            <th>Sumber daya</th>
            <th style={{ width: 50 }}>Sat</th>
            <th className="num" style={{ width: 100 }}>Kebutuhan</th>
            <th className="num" style={{ width: 100 }}>Harga (Rp)</th>
            <th className="num" style={{ width: 130 }}>Jumlah (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {sec("upah", "A. TENAGA KERJA")}
          {sec("bahan", "B. BAHAN")}
          {sec("alat", "C. PERALATAN")}
        </tbody>
      </table>
    );
  }
  return (
    <div className="pan">
      <div className="ptool">
        <b>{title}</b>
        <span className="muted">· pratinjau cetak A4</span>
        <span className="grow" />
        <button className="tbtn" onClick={() => runCmd("lap.print")} title="Cetak / simpan PDF (Ctrl+P)">
          <Printer />
          <span className="lbl">Cetak / PDF</span>
        </button>
        <button className="tbtn" onClick={() => runCmd("lap.csv")} title={type === "rab" ? "Ekspor RAB ke CSV untuk Excel" : "Ekspor laporan aktif ke .xlsx formula aktif"}>
          <Download />
          <span className="lbl">{type === "rab" ? "Excel (CSV)" : "Excel (.xlsx)"}</span>
        </button>
      </div>
      {ver.status !== "ok" && ver.status !== "loading" && (
        <div className="notice bad" data-versioned-unavailable role="alert">
          Total versi berversi belum tersedia: {verMsg}
        </div>
      )}
      {finalErrs.length > 0 && (
        <div className="notice" data-final-blocked role="alert">
          Pratinjau draf — cetak/PDF dan ekspor diblokir sampai {finalErrs.length} galat diperbaiki: {finalErrs.slice(0, 3).map((i) => `${i.id}: ${i.msg}`).join("; ")}{finalErrs.length > 3 ? " …" : ""}
        </div>
      )}
      <div className="paper-wrap" ref={ref}>
        <div className="paper">
          {body}
          <div className="sim">Titik Rancang Estimator NEXT · Putaran 6 · data contoh berlabel simulasi bila relevan</div>
        </div>
      </div>
    </div>
  );
}

export function LapParamPanel(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const ver = useVersionedSummary(p);
  const [type, setType] = useUi("lap.type", "rab");
  const [depth, setDepth] = useUi("lap.depth", 3);
  const [harga, setHarga] = useUi("lap.harga", true);
  const [paper, setPaper] = useUi("lap.paper", "A4");
  const [orient, setOrient] = useUi("lap.orient", "portrait");
  const [paperW, setPaperW] = useUi("lap.paperW", 210);
  const [paperH, setPaperH] = useUi("lap.paperH", 297);
  if (!p || !c) return null;
  return (
    <div className="pan">
      <div className="pan-body pad">
        <div className="sub-h">Jenis laporan</div>
        {TYPES.map(([k, t, d]) => (
          <button
            key={k}
            className={cls("rep", type === k && "sel")}
            data-rep={k}
            onClick={() => {
              setType(k);
              openPanel("doc.laporan");
            }}
          >
            <b>{t}</b>
            <span>{d}</span>
          </button>
        ))}
        <div className="sub-h">Parameter</div>
        <div className="frm">
          <label>Kedalaman RAB</label>
          <select className="ni" value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
            <option value={1}>Bab saja</option>
            <option value={2}>Bab + sub bab</option>
            <option value={3}>Lengkap sampai pekerjaan</option>
          </select>
          <label>Harga satuan</label>
          <label className="chk">
            <input type="checkbox" checked={harga} onChange={(e) => setHarga(e.target.checked)} /> tampilkan kolom
          </label>
          <label>Kertas cetak</label>
          <select className="ni" value={paper} onChange={(e) => setPaper(e.target.value)}>
            <option value="A4">A4</option>
            <option value="F4">F4 (Folio)</option>
            <option value="A3">A3</option>
            <option value="custom">Custom (mm)</option>
          </select>
          {String(paper).toLowerCase() === "custom" && (
            <>
              <label>Lebar (mm)</label>
              <input className="ni" type="number" value={paperW} onChange={(e) => setPaperW(Number(e.target.value))} />
              <label>Tinggi (mm)</label>
              <input className="ni" type="number" value={paperH} onChange={(e) => setPaperH(Number(e.target.value))} />
            </>
          )}
          <label>Orientasi</label>
          <select className="ni" value={orient} onChange={(e) => setOrient(e.target.value)}>
            <option value="portrait">Potret</option>
            <option value="landscape">Lanskap</option>
          </select>
        </div>
        <div className="sub-h">Proyek</div>
        <div className="kv">
          <span>Nama</span>
          <b>{p.info.name}</b>
          <span>Total RAB (sebelum pajak, berversi)</span>
          <b>{ver.status === "ok" ? `Rp ${rp(ver.summary.a)}` : "—"}</b>
          <span>Pekerjaan</span>
          <b>{c.nItems}</b>
        </div>
      </div>
    </div>
  );
}

const MAP: [string, string][] = [
  ["Pilih baris di RAB", "Properties, Detail AHSP, Rincian Volume, Catatan, Biaya & Progres, Daftar Elemen, Model BIM (sorot), Jadwal (aktivitas), Rekap & Distribusi Biaya (bab), status bar"],
  ["Klik elemen di Model BIM", "Properti Elemen + memilih pekerjaan beton terkait di RAB (lalu seluruh panel di atas mengikuti)"],
  ["Klik aktivitas di Jadwal / baris Pengendalian", "Memilih bab / sub bab di RAB; Model menyorot seluruh elemen kelompok tersebut"],
  ["Klik masalah di Validasi, bab di Navigator / Rekap / Grafik", "RAB membuka bab induk dan menggulir ke baris tersebut"],
  ["Klik ganda AHSP di Database Master", "Menerapkan analisa ke pekerjaan aktif; harga satuan dan total langsung diperbarui"],
  ["Ubah Rincian Volume / Kalkulator", "Kolom Volume RAB, jumlah harga, rekap, kebutuhan sumber daya"],
  ["Geser Timeline 4D", "Warna status elemen pada Model BIM"],
];

export function BantuanDoc(_: PanelProps) {
  const ref = usePersistScroll("bantuan");
  return (
    <div className="pan">
      <div className="pan-body pad help" ref={ref}>
        <h2>Titik Rancang Estimator NEXT — panduan singkat</h2>
        <p className="muted">Putaran 6: RAB, database/AHSP/BBS, BIM quantity takeoff, CPM/4D, cost control 5D, laporan dan pemulihan dalam satu data proyek. Dokumentasi lengkap ada di docs/PUTARAN-6.md.</p>
        <h3>Mulai bekerja</h3>
        <ol>
          <li>
            <b>File › Proyek Baru</b> (Alt+N) → isi nama → lembar RAB kosong terbuka. Klik <b>Tambah Bab pertama</b> atau tempel baris dari Excel.
          </li>
          <li>Isi sel langsung seperti di Excel: panah untuk berpindah, <kbd>Enter</kbd>/<kbd>F2</kbd> atau langsung ketik untuk mengubah, <kbd>Tab</kbd> ke kanan, <kbd>Esc</kbd> batal. Kolom Volume menerima rumus seperti <kbd>=2*3,5</kbd>.</li>
          <li>Ketik kode pada kolom <b>Kode AHSP</b> (ada saran otomatis) atau klik ganda analisa di <b>Database Master</b>.</li>
          <li>Buka <b>Rincian Volume</b> untuk menghitung volume dari dimensi; setiap baris memperlihatkan rumus dan sketsanya.</li>
          <li>BIM sepenuhnya opsional — workspace Estimasi tidak menampilkan panel model sama sekali.</li>
        </ol>
        <h3>Mengatur ruang kerja (docking)</h3>
        <ul>
          <li><b>Seret tab</b> = memindahkan satu panel saja. <b>Seret area kosong di bilah tab</b> = memindahkan seluruh kelompok.</li>
          <li>Saat menyeret: lepaskan di tengah panel lain untuk menggabung sebagai tab, di tepinya untuk membelah (kiri/kanan/atas/bawah), pada penanda di tepi layar untuk dock ke sisi workspace, atau di luar area kerja untuk menjadikannya floating. <kbd>Esc</kbd> membatalkan.</li>
          <li>Tanpa drag: klik kanan tab atau tombol <b>⋮</b> → Dock ke sisi, Pisahkan, Gabung dengan, Float, Auto-hide, Maksimalkan.</li>
          <li>Klik ganda tab atau <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> = maksimalkan / restore. Klik ganda pembatas = samakan ukuran.</li>
          <li>Panel yang ditutup dibuka kembali lewat <b>Tampilan › Panel</b>, ribbon, Navigator, atau <kbd>Ctrl</kbd>+<kbd>K</kbd>.</li>
          <li>Ikon gembok pada bilah konteks panel = <b>kunci konteks</b>: panel berhenti mengikuti pilihan sehingga dua pekerjaan dapat dibandingkan.</li>
          <li>Susunan tersimpan otomatis per workspace. <b>Tampilan › Simpan Sebagai</b> membuat workspace pribadi; <b>Reset</b> mengembalikan bawaan tanpa menyentuh data proyek.</li>
        </ul>
        <h3>Peta hubungan panel</h3>
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ width: "34%" }}>Tindakan</th>
              <th>Panel / dokumen yang ikut diperbarui</th>
            </tr>
          </thead>
          <tbody>
            {MAP.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Pintasan keyboard</h3>
        <div className="keys">
          {COMMANDS.filter((x) => x.keys).map((x) => (
            <span key={x.id}>
              <kbd>{x.keys}</kbd> {x.title}
            </span>
          ))}
          <span>
            <kbd>Alt+Q</kbd> Cari perintah (alternatif)
          </span>
          <span>
            <kbd>Spasi</kbd> Lipat / buka kelompok di RAB
          </span>
        </div>
        <h3>Dokumen dan panel ({PANELS.length})</h3>
        <table className="tbl">
          <tbody>
            {PANELS.map((x) => (
              <tr key={x.id}>
                <td style={{ width: 150 }}>
                  <b>{x.title}</b>
                </td>
                <td style={{ width: 70 }}>{x.kind === "doc" ? "Dokumen" : "Panel"}</td>
                <td style={{ width: 110 }}>{x.cat}</td>
                <td>{x.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Alur lengkap</h3><ol><li>Susun RAB atau tempel Excel, pilih buku harga dan AHSP, lalu rincikan volume/BBS.</li><li>Bila memakai BIM, ambil kuantitas dari rules; snapshot sebelum revisi model.</li><li>Buat jadwal dari WBS, atur kalender dan dependensi, hitung CPM, lalu simpan baseline.</li><li>Catat progres, biaya aktual dan opname; terbitkan termin dan pembayaran untuk EVM/cash flow.</li><li>Ekspor workbook atau cetak PDF dari Data &amp; Integritas dan Pratinjau Laporan.</li></ol>
        <h3>Batas versi browser</h3><ul><li>Model bawaan dan buku harga adalah data simulasi berlabel. JSON konektor Revit dapat diimpor penuh; IFC STEP baru membaca metadata entitas, bukan triangulasi geometri.</li><li>Kurva S dan histogram memakai distribusi linear di dalam aktivitas.</li><li>Penyimpanan browser bukan pengganti berkas proyek desktop dengan transaksi atomik.</li></ul><SimTag>PUTARAN 6</SimTag>
      </div>
    </div>
  );
}
