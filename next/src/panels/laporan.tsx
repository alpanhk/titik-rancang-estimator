"use client";
// Pelaporan: pratinjau cetak, parameter laporan, dan dokumen Bantuan.
import { Download, Printer } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp, terbilang } from "@/core/format";
import { usePersistScroll } from "@/core/store";
import { activities, ancestors, ohpPct, resourceNeeds, summarize } from "@/domain/compute";
import { bbsLength, bbsTotal, bbsWeight, cashFlow, criticalPath, earnedValue, fmtDate, weekDate } from "@/domain/integration";
import { VOL_KINDS, volRowValue } from "@/domain/volume";
import { COMMANDS, runCmd } from "@/registry/commands";
import { PANELS } from "@/registry/meta";
import { openPanel } from "@/state/layout";
import { useComputed, useProject } from "@/state/project";
import { useSel, useUi } from "@/state/ui";
import { SimTag, type PanelProps } from "./common";
import { AhspTable, exprWith } from "./estimasi";

const TYPES: [string, string, string][] = [
  ["rab", "Rencana Anggaran Biaya", "Daftar pekerjaan, volume, harga satuan, jumlah"],
  ["rekap", "Rekapitulasi", "Jumlah per bab, PPN, pembulatan, terbilang"],
  ["ahsp", "Analisa Harga Satuan", "Seluruh AHSP yang dipakai proyek"],
  ["vol", "Backup Volume", "Rincian perhitungan volume bab aktif"],
  ["need", "Kebutuhan Sumber Daya", "Total upah, bahan dan alat"],
  ["bbs", "Bar Bending Schedule", "Mark, diameter, panjang dan berat besi"],
  ["schedule", "Jadwal dan Jalur Kritis", "Tanggal, float, baseline dan progres"],
  ["evm", "EVM dan Cash Flow", "PV/EV/AC, forecast, termin dan arus kas"],
];

export function LaporanDoc(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const [type] = useUi("lap.type", "rab");
  const [depth] = useUi("lap.depth", 3);
  const [harga] = useUi("lap.harga", true);
  const ref = usePersistScroll(`lap:${type}`);
  if (!p || !c) return null;
  const title = TYPES.find((t) => t[0] === type)?.[1] ?? "";
  const sum = summarize(p);
  const ppn = sum.pajak;
  const pc = ohpPct(p);
  let body = null;
  if (type === "rab") {
    const rows = c.rows.filter((r) => (r.type === "group" ? r.level < depth : depth >= 3));
    body = (
      <table>
        <thead>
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
              <td className="num">{r.type === "item" ? fmt(r.volume, 2) : ""}</td>
              {harga && <td className="num">{r.type === "item" ? fmt(r.price, 2) : ""}</td>}
              <td className="num">{fmt(r.total, 2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={harga ? 5 : 4}>Jumlah (sebelum pajak)</td>
            <td className="num">{fmt(sum.a, 2)}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Dasar pengenaan pajak (A − NONPPN)</td>
            <td className="num">{fmt(sum.dpp, 2)}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>PPN {fmt(sum.ppnRate, 0)}%</td>
            <td className="num">{fmt(ppn, 2)}</td>
          </tr>
          <tr>
            <td colSpan={harga ? 5 : 4}>Total akhir</td>
            <td className="num">{fmt(sum.totalAkhir, 2)}</td>
          </tr>
        </tfoot>
      </table>
    );
  } else if (type === "rekap") {
    const bulat = sum.bulat;
    body = (
      <>
        <table>
          <thead>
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
                  <td className="num">{fmt(r.total, 2)}</td>
                  <td className="num">{c.total ? fmt((r.total / c.total) * 100, 2) : ""}</td>
                </tr>
              ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>A. Jumlah (sebelum pajak)</td>
              <td className="num">{fmt(sum.a, 2)}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>B. Dasar pengenaan pajak</td>
              <td className="num">{fmt(sum.dpp, 2)}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>C. PPN {fmt(sum.ppnRate, 0)}%</td>
              <td className="num">{fmt(ppn, 2)}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>D. Total akhir</td>
              <td className="num">{fmt(sum.totalAkhir, 2)}</td>
              <td />
            </tr>
            <tr>
              <td colSpan={2}>D. Dibulatkan</td>
              <td className="num">{fmt(bulat, 2)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
        <p>
          <b>Terbilang:</b> {terbilang(bulat)}
        </p>
      </>
    );
  } else if (type === "ahsp") {
    const codes = [...new Set(c.rows.filter((r) => r.ahsp).map((r) => r.ahsp))].sort();
    body = codes.length ? (
      codes.map((code) => (
        <div key={code} className="blk">
          <h3>
            {code} — {c.rows.find((r) => r.ahsp === code)?.name.replace(/ Lantai \d.*$/, "")}
          </h3>
          <AhspTable code={code} pct={pc} />
        </div>
      ))
    ) : (
      <p>Belum ada pekerjaan yang memakai AHSP.</p>
    );
  } else if (type === "vol") {
    const top = sel ? (ancestors(c, sel)[0] ?? c.byId.get(sel)) : c.rows.find((r) => r.level === 0);
    const items = top ? c.rows.filter((r, i) => r.type === "item" && i > top.idx && (ancestors(c, r.id)[0]?.id === top.id || r.id === top.id)) : [];
    body = (
      <>
        <p>
          Bab aktif: <b>{top ? `${top.no} ${top.name}` : "—"}</b> (pilih pekerjaan lain di RAB untuk berganti bab)
        </p>
        <table>
          <thead>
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
  } else if (type === "bbs") {
    body = <table><thead><tr><th>Pekerjaan</th><th>Mark</th><th>Ø</th><th>Bentuk</th><th className="num">Panjang/btg</th><th className="num">Jumlah</th><th className="num">Berat (kg)</th></tr></thead><tbody>
      {(p.bbs??[]).map(r=><tr key={r.id}><td>{c.byId.get(r.itemId)?.name}</td><td>{r.mark}</td><td>{r.diameter}</td><td>{r.shape}</td><td className="num">{fmt(bbsLength(r),2)}</td><td className="num">{r.qty}</td><td className="num">{fmt(bbsWeight(r),2)}</td></tr>)}
    </tbody><tfoot><tr><td colSpan={6}>Total</td><td className="num">{fmt(bbsTotal(p.bbs??[]),2)} kg</td></tr></tfoot></table>;
  } else if (type === "schedule") {
    const cpm=criticalPath(p);
    body=<table><thead><tr><th>WBS</th><th>Aktivitas</th><th>Mulai</th><th>Selesai</th><th className="num">Durasi</th><th className="num">Float</th><th>Kritis</th><th className="num">Progres</th></tr></thead><tbody>
      {activities(p).filter(a=>!a.summary).map(a=><tr key={a.id}><td>{a.row.no}</td><td>{a.row.name}</td><td>{fmtDate(weekDate(p,a.start))}</td><td>{fmtDate(weekDate(p,a.end,true))}</td><td className="num">{fmt(a.end-a.start,1)} mg</td><td className="num">{fmt(cpm.nodes.get(a.id)?.float??0,1)}</td><td>{cpm.nodes.get(a.id)?.critical?"Ya":""}</td><td className="num">{fmt(a.prog,0)}%</td></tr>)}
    </tbody></table>;
  } else if (type === "evm") {
    const ev=earnedValue(p);
    body=<><table><tbody>{[["BAC (RAP)",rp(ev.bac)],["Planned Value",rp(ev.pv)],["Earned Value",rp(ev.ev)],["Actual Cost",rp(ev.ac)],["CPI",fmt(ev.cpi,3)],["SPI",fmt(ev.spi,3)],["Estimate at Completion",rp(ev.eac)],["Estimate to Complete",rp(ev.etc)],["Forecast durasi",`${fmt(ev.forecastWeeks,1)} minggu`]].map(([k,v])=><tr key={k}><td>{k}</td><td className="num"><b>{v}</b></td></tr>)}</tbody></table>
    <h3>Cash flow mingguan</h3><table><thead><tr><th>Minggu</th><th className="num">Rencana</th><th className="num">Aktual</th><th className="num">Tagihan</th><th className="num">Dibayar</th><th className="num">Kumulatif</th></tr></thead><tbody>{cashFlow(p).map(w=><tr key={w.week}><td>{w.week+1}</td><td className="num">{rp(w.planned)}</td><td className="num">{rp(w.actual)}</td><td className="num">{rp(w.billing)}</td><td className="num">{rp(w.payment)}</td><td className="num">{rp(w.cumulative)}</td></tr>)}</tbody></table></>;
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
        <button className="tbtn" onClick={() => runCmd("lap.csv")} title="Ekspor RAB ke CSV untuk Excel">
          <Download />
          <span className="lbl">Excel (CSV)</span>
        </button>
      </div>
      <div className="paper-wrap" ref={ref}>
        <div className="paper">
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
            </div>
          </div>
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
  const [type, setType] = useUi("lap.type", "rab");
  const [depth, setDepth] = useUi("lap.depth", 3);
  const [harga, setHarga] = useUi("lap.harga", true);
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
        </div>
        <div className="sub-h">Proyek</div>
        <div className="kv">
          <span>Nama</span>
          <b>{p.info.name}</b>
          <span>Total RAB</span>
          <b>Rp {rp(c.total)}</b>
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
