import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { readEdition } from "@/lib/frozen";
import { DOCUMENT_CATALOG, BOOK_LABEL } from "@/lib/docs";
import { PrintButton } from "@/components/PrintButton";
import { formatNumber, percent, rupiah, tanggalIndonesia, terbilang } from "@/lib/format";
import type { BaselineSnapshot } from "@/lib/calc";

export const dynamic = "force-dynamic";

function chunk<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [[]];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type ProjectMeta = {
  name: string;
  code: string;
  owner: string;
  consultant: string;
  location: string;
  pricePeriod: string;
  revNo: number;
  templateName: string;
  dataStatus: string;
  modelName: string;
  scopeNote: string;
  assumptions: string;
  exclusions: string;
  startDate: string;
  workDays: string;
  overheadPct: number;
  profitPct: number;
  smkkPct: number;
  taxPct: number;
};

function Kop({ project, code, title, subtitle }: { project: ProjectMeta; code: string; title: string; subtitle?: string }) {
  return (
    <div className="print-kop">
      <div>
        <p className="print-meta" style={{ letterSpacing: "0.16em" }}>TITIK RANCANG ESTIMATOR · {project.templateName}</p>
        <p className="print-title">{title}</p>
        <p className="print-meta">{subtitle}</p>
      </div>
      <div style={{ textAlign: "right" }}>
        <p className="print-meta"><strong>{code}</strong> · Rev.{project.revNo}</p>
        <p className="print-meta">{project.code}</p>
        <p className="print-meta">{tanggalIndonesia(new Date())}</p>
      </div>
    </div>
  );
}

function Sheet({
  project,
  code,
  title,
  subtitle,
  index,
  total,
  children,
  continued,
}: {
  project: ProjectMeta;
  code: string;
  title: string;
  subtitle?: string;
  index: number;
  total: number;
  children: ReactNode;
  continued?: boolean;
}) {
  return (
    <section className="sheet" style={{ marginBottom: "10mm" }}>
      <Kop project={project} code={code} title={continued ? `${title} (lanjutan)` : title} subtitle={subtitle} />
      {children}
      <div style={{ marginTop: "6pt", display: "flex", justifyContent: "space-between" }} className="print-meta">
        <span>{project.name} · {project.code} · Rev.{project.revNo} · status data: {project.dataStatus}</span>
        <span>Halaman {index} dari {total}</span>
      </div>
    </section>
  );
}

function Signatures({ project, roles }: { project: ProjectMeta; roles: [string, string][] }) {
  return (
    <div className="sign-block" style={{ marginTop: "10pt" }}>
      <p style={{ fontSize: "9pt", marginBottom: "4pt" }}>
        {tanggalIndonesia(new Date(), false)} — disusun dan diperiksa sesuai lingkup pekerjaan.
      </p>
      <table className="print-table" style={{ marginTop: "4pt" }}>
        <thead>
          <tr>{roles.map(([role]) => <th key={role} style={{ textAlign: "center" }}>{role}</th>)}</tr>
        </thead>
        <tbody>
          <tr>
            {roles.map(([role, name]) => (
              <td key={role} style={{ height: "70pt", verticalAlign: "bottom", textAlign: "center" }}>
                <span style={{ display: "block", borderBottom: "0.6pt solid #333", margin: "0 14pt 3pt" }} />
                {name}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function BlankRows({ cols, count }: { cols: number; count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <tr key={i}>
          {Array.from({ length: cols }).map((__, j) => (
            <td key={j} style={{ height: "16pt" }}>&nbsp;</td>
          ))}
        </tr>
      ))}
    </>
  );
}

const FORM_DOCS: Record<string, { title: string; intro: string; columns: string[]; rows: number; signature: [string, string][]; note: string }> = {
  "B2-09": {
    title: "Draf RKS dan Spesifikasi Teknis",
    intro:
      "Draf terhubung ke kode pekerjaan RAB. Isian teknis wajib ditinjau penanggung jawab teknis; sistem tidak mengarang spesifikasi atau metode.",
    columns: ["Kode pekerjaan", "Uraian pekerjaan", "Metode pelaksanaan (diisi)", "Spesifikasi/mutu (diisi)", "Penanggung jawab", "Catatan"],
    rows: 14,
    signature: [["Disusun oleh", "Penanggung jawab teknis"], ["Diperiksa oleh", "Konsultan pengawas"], ["Disetujui oleh", "Pemilik pekerjaan"]],
    note: "Isian bertanda kosong belum diverifikasi.",
  },
  "B2-10": {
    title: "Rencana Mutu, ITP dan Checklist",
    intro:
      "Rencana inspeksi dan pengujian. Hasil pemeriksaan hanya diisi setelah pengujian nyata dilakukan; tidak ada hasil otomatis.",
    columns: ["No", "Item pekerjaan", "Titik pemeriksaan", "Metode uji", "Frekuensi", "Kriteria terima", "Hasil (diisi)", "Status"],
    rows: 14,
    signature: [["Pelaksana", "Quality Engineer"], ["Pengawas", "Konsultan pengawas"], ["Pemilik", "PPK/Pemilik"]],
    note: "Formulir hasil kosong — bukan bukti pengujian.",
  },
  "B2-11": {
    title: "Register Dokumen K3 dan Lingkungan",
    intro: "Register dokumen keselamatan dan lingkungan sesuai lingkup proyek. Unggahan dokumen menunggu pelaksana.",
    columns: ["No", "Jenis dokumen", "Nomor/versi", "Tanggal", "Masa berlaku", "Status", "Keterangan"],
    rows: 12,
    signature: [["Disusun", "Petugas K3"], ["Diperiksa", "Pengawas"], ["Disetujui", "Pemilik"]],
    note: "Tidak ada dokumen K3 yang disertakan pada paket ini.",
  },
  "B3-01": {
    title: "Laporan Harian",
    intro: "Formulir lapangan: cuaca, tenaga kerja, alat, material, pekerjaan terlaksana, kendala, foto, dan rencana tindak lanjut.",
    columns: ["Uraian", "Volume/kuantitas", "Lokasi", "Keterangan/bukti"],
    rows: 14,
    signature: [["Pelaksana", "Site Engineer"], ["Pengawas", "Konsultan pengawas"]],
    note: "Formulir kosong; rekap mingguan tidak boleh menggandakan volume yang dicatat di sini.",
  },
  "B3-06": {
    title: "RFI, Instruksi Lapangan dan Permintaan Pemeriksaan",
    intro: "Formulir permintaan informasi dan pemeriksaan pekerjaan. Nomor dan tindakan diisi saat digunakan.",
    columns: ["Nomor", "Tanggal", "Perihal", "Lokasi/elemen", "Permintaan/informasi", "Tanggapan", "Status"],
    rows: 12,
    signature: [["Diajukan", "Site Engineer"], ["Ditanggapi", "Perencana"], ["Diketahui", "Pengawas"]],
    note: "Formulir kosong; persetujuan harus merujuk tindakan nyata.",
  },
  "B3-07": {
    title: "Persetujuan Material",
    intro: "Formulir pengajuan dan persetujuan material. Merek, asal, dan mutu wajib diisi pelaksana.",
    columns: ["No", "Nama material", "Merek/asal", "Spesifikasi", "Jumlah", "Dokumen pendukung", "Keputusan", "Catatan"],
    rows: 12,
    signature: [["Diajukan", "Pelaksana"], ["Diperiksa", "Pengawas"], ["Disetujui", "Pemilik"]],
    note: "Tidak ada persetujuan material yang disimulasikan.",
  },
  "B3-08": {
    title: "Notulen Rapat dan NCR",
    intro: "Catatan ketidaksesuaian, akar masalah, tindakan perbaikan, dan tenggat. Formulir perlu dilengkapi.",
    columns: ["No", "Tanggal", "Uraian temuan", "Akar masalah", "Tindakan perbaikan", "PIC", "Tenggat", "Status"],
    rows: 12,
    signature: [["Notulis", "Quality Engineer"], ["Diketahui", "Pengawas"], ["Disetujui", "Pemilik"]],
    note: "Formulir kosong.",
  },
  "B3-10": {
    title: "Daftar Cacat, Commissioning, Garansi, dan Manual O&M",
    intro: "Daftar cacat/pekerjaan tersisa, hasil pengujian, commissioning, dan dokumen garansi. Hasil tidak dikarang.",
    columns: ["No", "Item", "Uraian cacat/pekerjaan tersisa", "Lokasi", "Tindakan", "Target selesai", "Status"],
    rows: 12,
    signature: [["Pelaksana", "Site Manager"], ["Pengawas", "Konsultan pengawas"], ["Pemilik", "PPK/Pemilik"]],
    note: "Formulir kosong; manual O&M menunggu dokumen pemasok.",
  },
  "B3-11": {
    title: "Berita Acara Serah Terima",
    intro: "Draf berpenanda. Tanggal, lingkup, dan daftar kekurangan wajib dilengkapi sebelum tanda tangan.",
    columns: ["No", "Uraian", "Volume", "Satuan", "Keterangan"],
    rows: 10,
    signature: [["Yang menyerahkan", "Penyedia jasa"], ["Yang menerima", "Pemilik pekerjaan"], ["Saksi", "Konsultan pengawas"]],
    note: "Draf tanpa tanda tangan; bukan bukti serah terima.",
  },
  "B3-12": {
    title: "Manual O&M dan Garansi",
    intro: "Lembar inventaris dokumen operasi-pemeliharaan dan garansi. Dilampirkan setelah diterima dari pemasok.",
    columns: ["No", "Peralatan/sistem", "Dokumen", "Nomor", "Masa garansi", "Berlaku sampai", "Lampiran"],
    rows: 12,
    signature: [["Pelaksana", "Site Manager"], ["Disetujui", "Pemilik"]],
    note: "Belum ada dokumen pemasok yang dilampirkan.",
  },
};

export default async function PrintPage({ params,searchParams }: { params: Promise<{ id: string; kode: string }>;searchParams:Promise<{terbit?:string}> }) {
  const { id, kode } = await params;
  const publication=Number((await searchParams).terbit)||undefined;
  if(!DOCUMENT_CATALOG.some(d=>d.code===kode.toUpperCase()))notFound();
  const loaded = await readEdition(Number(id),kode.toUpperCase(),publication);
  if (!loaded) notFound();
  const { bundle, result } = loaded;
  const project = bundle.project;
  const meta: ProjectMeta = {
    name: project.name,
    code: project.code,
    owner: project.owner,
    consultant: project.consultant,
    location: project.location,
    pricePeriod: project.pricePeriod,
    revNo: project.revNo,
    templateName: project.templateName,
    dataStatus: project.dataStatus,
    modelName: project.modelName,
    scopeNote: project.scopeNote,
    assumptions: project.assumptions,
    exclusions: project.exclusions,
    startDate: project.startDate,
    workDays: project.workDays,
    overheadPct: project.overheadPct,
    profitPct: project.profitPct,
    smkkPct: project.smkkPct,
    taxPct: project.taxPct,
  };
  const def = DOCUMENT_CATALOG.find((d) => d.code.toUpperCase() === kode.toUpperCase());
  const code = def?.code ?? kode.toUpperCase();
  const title = def?.title ?? "Dokumen";
  const paper = def?.paper ?? "A4";
  const baseline = result.baseline?.snapshot as BaselineSnapshot | undefined;
  const base = result.schedule.totalBase;
  const dataSignatures: [string, string][] = [
    ["Disusun oleh", project.consultant || "Konsultan Perencana"],
    ["Diperiksa oleh", "Pengawas / Ahli"],
    ["Disetujui oleh", project.owner || "Pemilik Pekerjaan"],
  ];
  const estimator = "Estimator";

  type SheetSpec = { title: string; body: ReactNode };
  const sheets: SheetSpec[] = [];

  const push = (title: string, body: ReactNode) => sheets.push({ title, body });

  // ---------- BUKU 1 ----------
  if (code === "B1-01") {
    push(title, (
      <div>
        <div style={{ border: "2pt solid #10202a", padding: "22mm 16mm", textAlign: "center", marginTop: "12mm" }}>
          <div style={{ width: "38mm", height: "24mm", border: "0.8pt dashed #666", margin: "0 auto 10mm", display: "grid", placeItems: "center", fontSize: "8pt", color: "#666" }}>
            LOGO TEMPLATE
          </div>
          <p style={{ letterSpacing: "0.28em", fontSize: "10pt", marginBottom: "6mm" }}>RENCANA ANGGARAN BIAYA</p>
          <p style={{ fontSize: "26pt", fontWeight: 700, margin: 0, lineHeight: 1.1 }}>ENGINEER&apos;S ESTIMATE</p>
          <p style={{ fontSize: "14pt", marginTop: "4mm" }}>{project.name}</p>
          <p style={{ fontSize: "11pt", marginTop: "2mm" }}>{project.location}</p>
          <div style={{ marginTop: "14mm", fontSize: "10pt", textAlign: "left", maxWidth: "120mm", marginInline: "auto" }}>
            <p><strong>Pemilik:</strong> {project.owner || "—"}</p>
            <p><strong>Konsultan:</strong> {project.consultant || "—"}</p>
            <p><strong>Tahun anggaran:</strong> {new Date(project.startDate).getFullYear()}</p>
            <p><strong>Nomor dokumen:</strong> {project.code}/RAB/Rev.{project.revNo}/{new Date(project.startDate).getFullYear()}</p>
            <p><strong>Revisi:</strong> Rev.{project.revNo}</p>
          </div>
          <p style={{ marginTop: "12mm", fontSize: "9pt" }}>Status data: {project.dataStatus === "simulasi" ? "SIMULASI — bukan dokumen resmi" : project.dataStatus}</p>
          <p style={{ fontSize: "8pt", marginTop: "2mm" }}>Template: {project.templateName} · disusun dengan Titik Rancang Estimator</p>
        </div>
      </div>
    ));
  }

  if (code === "B1-02") {
    push(title, (
      <div>
        <table className="print-table">
          <tbody>
            {[
              ["Nama proyek", project.name],
              ["Kode proyek", project.code],
              ["Lokasi", project.location],
              ["Pemilik pekerjaan", project.owner || "—"],
              ["Konsultan perencana", project.consultant || "—"],
              ["Periode harga", project.pricePeriod],
              ["Tanggal mulai", tanggalIndonesia(project.startDate, true)],
              ["Hari kerja", project.workDays.split(",").join(", ")],
              ["Model RVT", project.modelName || "—"],
              ["Template dokumen", project.templateName],
              ["Revisi aktif", `Rev.${project.revNo}`],
              ["Nilai akhir RAB", rupiah(result.rab.total)],
              ["Terbilang", terbilang(result.rab.total)],
              ["Status data", project.dataStatus],
            ].map(([k, v]) => (
              <tr key={k}><th style={{ width: "32%" }}>{k}</th><td>{v}</td></tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "8pt", fontSize: "10pt" }}>Daftar revisi</p>
        <table className="print-table">
          <thead><tr><th>Rev</th><th>Tanggal</th><th>Uraian perubahan</th><th>Disusun</th><th>Diperiksa</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>{tanggalIndonesia(project.startDate)}</td><td>Penyusunan awal RAB, AHSP, jadwal, dan baseline.</td><td>{estimator}</td><td>—</td></tr>
            {bundle.syncEvents.filter((e) => ["harga", "sinkron", "item-manual", "ganti-total"].includes(e.kind)).slice(0, 8).map((e, i) => (
              <tr key={e.id}><td>{i + 2}</td><td>{tanggalIndonesia(e.createdAt)}</td><td>{e.detail}</td><td>{e.actor}</td><td>—</td></tr>
            ))}
            <BlankRows cols={5} count={2} />
          </tbody>
        </table>
        <Signatures project={meta} roles={dataSignatures} />
      </div>
    ));
  }

  if (code === "B1-03") {
    push(title, (
      <div>
        <p style={{ fontWeight: 700 }}>Daftar isi paket dokumen</p>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Dokumen</th><th>Buku</th><th>Status</th><th>Halaman</th></tr></thead>
          <tbody>
            {DOCUMENT_CATALOG.map((d) => {
              const doc = bundle.documents.find((x) => x.code === d.code);
              return (
                <tr key={d.code}>
                  <td>{d.code}</td>
                  <td>{d.title}</td>
                  <td>{d.book}</td>
                  <td>{doc?.kind === "otomatis" ? "Dihitung otomatis" : doc?.kind === "data" ? "Dari data proyek" : "Formulir diisi"}</td>
                  <td style={{ textAlign: "right" }}>—</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "8pt" }}>Lingkup, asumsi, dan pengecualian</p>
        <table className="print-table">
          <tbody>
            <tr><th style={{ width: "26%" }}>Lingkup model</th><td>{project.scopeNote || "Belum diisi."}</td></tr>
            <tr><th>Asumsi</th><td>{project.assumptions || "Belum diisi."}</td></tr>
            <tr><th>Pengecualian</th><td>{project.exclusions || "Belum diisi."}</td></tr>
            <tr><th>Aturan pengukuran</th><td>Luas bersih Revit untuk dinding/cat dengan bukaan dikurangi satu kali; rincian manual ditambahkan atau dikurangkan terpisah; tidak ada pengurangan ganda. Satuan akhir mengikuti item.</td></tr>
            <tr><th>Acuan harga</th><td>HSD bertanggal pada periode {project.pricePeriod}; AHSP memuat sumber dan edisi. Harga langsung dari penawaran dicatat terpisah dari AHSP.</td></tr>
            <tr><th>Dasar persentase</th><td>Biaya umum {formatNumber(project.overheadPct, 2)}%, keuntungan {formatNumber(project.profitPct, 2)}%, SMKK {formatNumber(project.smkkPct, 2)}% dari biaya langsung; pajak {formatNumber(project.taxPct, 2)}% dari subtotal; pembulatan disajikan terbuka.</td></tr>
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "8pt" }}>Status acuan resmi</p>
        <table className="print-table">
          <thead><tr><th>Acuan</th><th>Keterangan</th><th>Status verifikasi</th></tr></thead>
          <tbody>
            <tr><td>Permen PUPR Nomor 8 Tahun 2023</td><td>Pedoman perkiraan biaya pekerjaan konstruksi bidang pekerjaan umum dan perumahan rakyat.</td><td>Belum terverifikasi pada proyek ini</td></tr>
            <tr><td>SE DJBK Nomor 47/SE/Dk/2026 dan lampiran</td><td>Surat edaran beserta lampiran; wajib diperiksa kesesuaiannya dengan tanggal dan bidang proyek.</td><td>Belum terverifikasi pada proyek ini</td></tr>
            <tr><td>Ketentuan daerah, dokumen pemilihan, kontrak</td><td>Periksa pengganti, ketentuan daerah, dan kontrak sesuai lokasi.</td><td>Menunggu dokumen</td></tr>
          </tbody>
        </table>
        <p className="print-meta" style={{ marginTop: "4pt" }}>Data resmi, modifikasi pengguna, dan simulasi dipisahkan; status proyek saat ini: <strong>{project.dataStatus}</strong>.</p>
      </div>
    ));
  }

  if (code === "B1-04") {
    push(title, (
      <div>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Kelompok pekerjaan</th><th style={{ textAlign: "right" }}>Subtotal (Rp)</th><th style={{ textAlign: "right" }}>Bobot</th></tr></thead>
          <tbody>
            {result.rab.groups.map((g) => (
              <tr key={g.key}>
                <td>{g.key}</td>
                <td>{g.label}</td>
                <td className="print-num">{rupiah(g.subtotal)}</td>
                <td className="print-num">{percent(result.rab.direct > 0 ? (g.subtotal / result.rab.direct) * 100 : 0, 2)}</td>
              </tr>
            ))}
            <tr className="print-group-row">
              <td colSpan={2}>A. Jumlah biaya langsung</td>
              <td className="print-num">{rupiah(result.rab.direct)}</td>
              <td className="print-num">100,00%</td>
            </tr>
            <tr><td>B</td><td>Biaya umum ({formatNumber(project.overheadPct, 2)}%)</td><td className="print-num">{rupiah(result.rab.overhead)}</td><td /></tr>
            <tr><td>C</td><td>Keuntungan ({formatNumber(project.profitPct, 2)}%)</td><td className="print-num">{rupiah(result.rab.profit)}</td><td /></tr>
            <tr><td>D</td><td>Biaya penerapan SMKK ({formatNumber(project.smkkPct, 2)}%)</td><td className="print-num">{rupiah(result.rab.smkk)}</td><td /></tr>
            <tr><td>E</td><td>Subtotal (A+B+C+D)</td><td className="print-num">{rupiah(result.rab.subtotal)}</td><td /></tr>
            <tr><td>F</td><td>Pajak ({formatNumber(project.taxPct, 2)}% dari subtotal)</td><td className="print-num">{rupiah(result.rab.tax)}</td><td /></tr>
            <tr><td>G</td><td>Pembulatan</td><td className="print-num">{rupiah(result.rab.rounding)}</td><td /></tr>
            <tr className="print-group-row"><td colSpan={2}>NILAI AKHIR (E+F+G)</td><td className="print-num">{rupiah(result.rab.total)}</td><td /></tr>
          </tbody>
        </table>
        <p style={{ marginTop: "6pt" }}><strong>Terbilang:</strong> {terbilang(result.rab.total)}</p>
        <p className="print-meta">
          Rekonsiliasi: jumlah backup volume {rupiah(result.items.reduce((a, i) => a + i.amount, 0))} = biaya langsung {rupiah(result.rab.direct)} = rekap.
          Selisih pembulatan {rupiah(result.rab.rounding)} disajikan terbuka. Dokumen ini adalah {project.dataStatus === "simulasi" ? "SIMULASI" : project.dataStatus} dan bukan HPS resmi.
        </p>
        <Signatures project={meta} roles={dataSignatures} />
      </div>
    ));
  }

  if (code === "B1-05" || code === "B1-06") {
    const withPrice = code === "B1-05";
    const flat = result.rab.groups.flatMap((g) => g.items.map((it) => ({ group: g, it })));
    const pages = chunk(flat, 26);
    let no = 0;
    pages.forEach((pageItems, pageIdx) => {
      push(`${title}${pageIdx > 0 ? " (lanjutan)" : ""}`, (
        <div>
          {pageIdx === 0 && !withPrice ? (
            <p className="print-meta">Berkas ini disaring: kolom harga satuan, jumlah, bobot, dan seluruh data biaya internal tidak disertakan.</p>
          ) : null}
          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }}>No</th>
                <th style={{ width: "9%" }}>Kode</th>
                <th>Uraian pekerjaan</th>
                <th style={{ width: "7%" }}>Satuan</th>
                <th style={{ width: "10%", textAlign: "right" }}>Volume</th>
                {withPrice ? <th style={{ width: "13%", textAlign: "right" }}>HSP (Rp)</th> : null}
                {withPrice ? <th style={{ width: "15%", textAlign: "right" }}>Jumlah (Rp)</th> : null}
              </tr>
            </thead>
            <tbody>
              {pageItems.map(({ group, it }, idx) => {
                const showGroup = idx === 0 || pageItems[idx - 1].group.key !== group.key;
                no = flat.findIndex((f) => f.it.item.id === it.item.id) + 1;
                return (
                  <FragmentRows key={it.item.id}>
                    {showGroup ? (
                      <tr className="print-group-row"><td colSpan={withPrice ? 7 : 5}>{group.key} · {group.label}</td></tr>
                    ) : null}
                    <tr>
                      <td className="print-num">{no}</td>
                      <td>{it.item.code}</td>
                      <td>{it.item.name}<span className="print-meta"> · {it.item.location}</span></td>
                      <td>{it.item.unit}</td>
                      <td className="print-num">{formatNumber(it.usedVolume, 2)}</td>
                      {withPrice ? <td className="print-num">{rupiah(it.hsp)}</td> : null}
                      {withPrice ? <td className="print-num">{rupiah(it.amount)}</td> : null}
                    </tr>
                  </FragmentRows>
                );
              })}
              {pageIdx === pages.length - 1 ? (
                <tr className="print-group-row">
                  <td colSpan={withPrice ? 6 : 4}>{withPrice ? "JUMLAH BIAYA LANGSUNG" : "JUMLAH ITEM"}</td>
                  <td className="print-num">{withPrice ? rupiah(result.rab.direct) : `${flat.length} item`}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
          {pageIdx === pages.length - 1 ? (
            withPrice ? <Signatures project={meta} roles={dataSignatures} /> : <p className="print-meta" style={{ marginTop: "6pt" }}>BOQ tanpa harga untuk keperluan penawaran. Isian harga dilakukan pada dokumen penawaran terpisah.</p>
          ) : null}
        </div>
      ));
    });
  }

  if (code === "B1-07") {
    const flat = result.items.flatMap((it) => it.contributors.map((c) => ({ it, c })));
    const pages = chunk(flat, 24);
    pages.forEach((pageRows, pageIdx) => {
      push(`${title}${pageIdx > 0 ? " (lanjutan)" : ""}`, (
        <div>
          <table className="print-table">
            <thead>
              <tr>
                <th>Kode</th><th>Uraian &amp; sumber</th><th>Lokasi</th><th>Metode</th>
                <th style={{ textAlign: "right" }}>Volume</th><th>Sat</th>
                <th style={{ textAlign: "right" }}>Tambah</th><th style={{ textAlign: "right" }}>Kurang</th>
                <th>Rumus / bukti</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map(({ it, c }) => (
                <tr key={c.id}>
                  <td>{it.item.code}</td>
                  <td>{it.item.name}<span className="print-meta"><br />{c.kind === "revit" ? `Revit · ${c.elementUniqueId ?? ""}` : c.kind === "manual_add" ? "Rincian manual (+)" : "Pengurangan manual (−)"} · {c.label}</span></td>
                  <td>{c.location}</td>
                  <td>{c.method}</td>
                  <td className="print-num">{formatNumber(c.quantity, 2)}</td>
                  <td>{c.unit}</td>
                  <td className="print-num">{c.kind === "manual_add" ? formatNumber(c.quantity, 2) : "—"}</td>
                  <td className="print-num">{c.kind === "manual_deduct" ? formatNumber(c.quantity, 2) : "—"}</td>
                  <td>{c.formula || c.note}{c.evidence ? <span className="print-meta"><br />Bukti: {c.evidence}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {pageIdx === pages.length - 1 ? (
            <>
              <p style={{ fontWeight: 700, marginTop: "6pt" }}>Subtotal per item</p>
              <table className="print-table">
                <thead><tr><th>Kode</th><th>Uraian</th><th>Mode</th><th style={{ textAlign: "right" }}>Dari Revit</th><th style={{ textAlign: "right" }}>Tambahan</th><th style={{ textAlign: "right" }}>Pengurangan</th><th style={{ textAlign: "right" }}>Volume dipakai</th><th>Sat</th></tr></thead>
                <tbody>
                  {result.items.map((it) => (
                    <tr key={it.item.id}>
                      <td>{it.item.code}</td><td>{it.item.name}</td><td>{it.item.mode}</td>
                      <td className="print-num">{formatNumber(it.revitQty, 2)}</td>
                      <td className="print-num">{formatNumber(it.addQty, 2)}</td>
                      <td className="print-num">{formatNumber(it.deductQty, 2)}</td>
                      <td className="print-num">{formatNumber(it.usedVolume, 2)}</td>
                      <td>{it.item.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Signatures project={meta} roles={[["Disusun", estimator], ["Diperiksa", "Pengawas"], ["Disetujui", project.owner || "Pemilik"]]} />
            </>
          ) : null}
        </div>
      ));
    });
  }

  if (code === "B1-08") {
    const used = bundle.analyses.filter((a) => result.items.some((it) => it.item.analysisId === a.id));
    const pages = chunk(used, 3);
    pages.forEach((pageAnalyses, pageIdx) => {
      push(`${title}${pageIdx > 0 ? " (lanjutan)" : ""}`, (
        <div>
          {pageAnalyses.map((a) => {
            const calc = result.analysisMap.get(a.id)!;
            return (
              <div key={a.id} style={{ marginBottom: "8pt" }}>
                <p style={{ fontWeight: 700, fontSize: "10pt" }}>{a.code} — {a.name} (per {a.unit})</p>
                <p className="print-meta">Acuan: {a.sourceRef} · {a.edition}</p>
                <table className="print-table" style={{ marginTop: "2pt" }}>
                  <thead><tr><th>Jenis</th><th>Komponen</th><th>Satuan</th><th style={{ textAlign: "right" }}>Koefisien</th><th style={{ textAlign: "right" }}>HSD (Rp)</th><th style={{ textAlign: "right" }}>Jumlah (Rp)</th></tr></thead>
                  <tbody>
                    {calc.isDirect ? (
                      <tr><td>Harga langsung</td><td>{a.directReason}</td><td>{a.unit}</td><td className="print-num">1,0000</td><td className="print-num">{rupiah(calc.hsp)}</td><td className="print-num">{rupiah(calc.hsp)}</td></tr>
                    ) : calc.components.map((c) => (
                      <tr key={c.id}>
                        <td>{c.kind}</td><td>{c.label}<span className="print-meta"><br />{c.note}</span></td><td>{c.unit}</td>
                        <td className="print-num">{formatNumber(c.coefficient, 4)}</td>
                        <td className="print-num">{rupiah(c.unitPrice)}</td>
                        <td className="print-num">{rupiah(c.amount)}</td>
                      </tr>
                    ))}
                    <tr className="print-group-row"><td colSpan={5}>HSP per {a.unit}</td><td className="print-num">{rupiah(calc.hsp)}</td></tr>
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      ));
    });
  }

  if (code === "B1-09") {
    push(title, (
      <table className="print-table">
        <thead><tr><th>Kode</th><th>Uraian pekerjaan</th><th>Analisis</th><th>Satuan</th><th style={{ textAlign: "right" }}>HSP (Rp)</th><th>Dasar</th></tr></thead>
        <tbody>
          {result.items.map((it) => (
            <tr key={it.item.id}>
              <td>{it.item.code}</td><td>{it.item.name}</td><td>{it.analysis?.analysis.code ?? "—"}</td><td>{it.item.unit}</td>
              <td className="print-num">{it.hsp > 0 ? rupiah(it.hsp) : "Perlu diperiksa"}</td>
              <td>{it.analysis?.isDirect ? "Harga langsung (penawaran/kontrak)" : "AHSP"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ));
  }

  if (code === "B1-10") {
    const kinds: [string, string][] = [["tenaga", "A. Upah tenaga kerja"], ["bahan", "B. Bahan dan material"], ["alat", "C. Peralatan"]];
    push(title, (
      <div>
        {kinds.map(([kind, label]) => (
          <div key={kind} style={{ marginBottom: "6pt" }}>
            <p style={{ fontWeight: 700 }}>{label}</p>
            <table className="print-table">
              <thead><tr><th>Kode</th><th>Nama</th><th>Spesifikasi</th><th>Satuan</th><th style={{ textAlign: "right" }}>Harga (Rp)</th><th>Lokasi</th><th>Berlaku</th><th>Sumber</th></tr></thead>
              <tbody>
                {bundle.resources.filter((r) => r.kind === kind).map((r) => (
                  <tr key={r.id}>
                    <td>{r.code}</td><td>{r.name}</td><td>{r.spec}</td><td>{r.unit}</td>
                    <td className="print-num">{rupiah(r.price)}</td><td>{r.location}</td><td>{tanggalIndonesia(r.validFrom)}</td>
                    <td>{r.source}<span className="print-meta"><br />{r.supplier} · {r.status}</span></td>
                  </tr>
                ))}
                {bundle.resources.filter((r) => r.kind === kind).length === 0 ? <BlankRows cols={8} count={3} /> : null}
              </tbody>
            </table>
          </div>
        ))}
        <p className="print-meta">Harga belum tentu termasuk pajak/ongkos angkut; status pajak dan sumber dicatat pada berkas proyek.</p>
      </div>
    ));
  }

  if (code === "B1-11") {
    push(title, (
      <div>
        <table className="print-table">
          <tbody>
            <tr><th style={{ width: "30%" }}>Dasar perhitungan</th><td>{formatNumber(project.smkkPct, 2)}% × biaya langsung {rupiah(result.rab.direct)}</td></tr>
            <tr><th>Nilai SMKK</th><td className="print-num">{rupiah(result.rab.smkk)}</td></tr>
            <tr><th>Status rincian</th><td>Rincian kebutuhan menunggu input penanggung jawab K3; nilai di atas adalah komponen persentase pada profil proyek.</td></tr>
          </tbody>
        </table>
        <table className="print-table" style={{ marginTop: "6pt" }}>
          <thead><tr><th>No</th><th>Uraian kebutuhan SMKK</th><th>Satuan</th><th style={{ textAlign: "right" }}>Volume</th><th style={{ textAlign: "right" }}>Harga</th><th style={{ textAlign: "right" }}>Jumlah</th><th>Dasar/acuan</th></tr></thead>
          <tbody><BlankRows cols={7} count={10} /></tbody>
        </table>
        <Signatures project={meta} roles={[["Disusun", "Petugas K3"], ["Diperiksa", "Pengawas"], ["Disetujui", project.owner || "Pemilik"]]} />
      </div>
    ));
  }

  if (code === "B1-12") {
    push(title, (
      <div>
        <p style={{ fontWeight: 700 }}>Rekap kebutuhan sumber daya</p>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Sumber daya</th><th>Satuan</th><th style={{ textAlign: "right" }}>Kebutuhan</th><th style={{ textAlign: "right" }}>Nilai</th></tr></thead>
          <tbody>
            {result.resourceNeeds.map((r) => (
              <tr key={r.code}><td>{r.code}</td><td>{r.name}</td><td>{r.unit}</td><td className="print-num">{formatNumber(r.quantity, 2)}</td><td className="print-num">{rupiah(r.amount)}</td></tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "6pt" }}>Pembanding harga &amp; sumber</p>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Sumber daya</th><th style={{ textAlign: "right" }}>Harga dipakai</th><th>Pemasok</th><th>Sumber/bukti</th><th>Status</th></tr></thead>
          <tbody>
            {bundle.resources.map((r) => (
              <tr key={r.id}><td>{r.code}</td><td>{r.name}</td><td className="print-num">{rupiah(r.price)}</td><td>{r.supplier}</td><td>{r.source}</td><td>{r.status}</td></tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "6pt" }}>Catatan perubahan revisi</p>
        <table className="print-table">
          <thead><tr><th>Tanggal</th><th>Jenis</th><th>Uraian</th><th>Sebelum</th><th>Sesudah</th></tr></thead>
          <tbody>
            {bundle.syncEvents.slice(0, 12).map((e) => (
              <tr key={e.id}><td>{tanggalIndonesia(e.createdAt)}</td><td>{e.kind}</td><td>{e.detail}</td><td>{e.beforeValue || "—"}</td><td>{e.afterValue || "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    ));
  }

  // ---------- BUKU 2 ----------
  if (code === "B2-01" || code === "B2-02") {
    const isCurve = code === "B2-02";
    const perPage = 14;
    const weekPages = chunk(result.schedule.weeks, perPage);

    weekPages.forEach((weekPage, pageIdx) => {
      push(`${title}${pageIdx > 0 ? " (lanjutan)" : ""}`, (
        <div>
          {pageIdx === 0 ? (
            <p className="print-meta">
              Baseline: {result.baseline?.label ?? "belum ditetapkan"} · Nilai dasar bobot {rupiah(base)} · Bobot aktivitas {percent(result.schedule.weightsSum, 2)} ·
              Grafik memakai garis penuh (rencana baseline), putus-putus (revisi), dan garis tebal (aktual).
            </p>
          ) : null}
          <table className="print-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th style={{ minWidth: "110pt" }}>Uraian</th>
                <th>Sat</th>
                <th style={{ textAlign: "right" }}>Volume</th>
                <th style={{ textAlign: "right" }}>Nilai dasar</th>
                <th style={{ textAlign: "right" }}>Bobot</th>
                {weekPage.map((w) => (
                  <th key={w.index} style={{ textAlign: "center", padding: "2pt", minWidth: "20pt" }}>{w.index}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.schedule.activities.map((a) => (
                <tr key={a.activity.id}>
                  <td>{a.activity.code}</td>
                  <td>{a.activity.name}<span className="print-meta">{a.activity.calendar}{a.critical ? " · kritis" : ""}</span></td>
                  <td>{a.items[0]?.item.item.unit ?? "—"}</td>
                  <td className="print-num">{a.items.map((x) => formatNumber(x.plannedVolume, 2)).join(" + ") || "—"}</td>
                  <td className="print-num">{rupiah(a.value)}</td>
                  <td className="print-num">{formatNumber(a.weight, 2)}%</td>
                  {weekPage.map((w) => (
                    <td key={w.index} style={{ background: w.index >= a.startWeek && w.index <= a.endWeek ? "#d8d4c8" : undefined }} />
                  ))}
                </tr>
              ))}
              {isCurve ? (
                <>
                  <tr className="print-group-row">
                    <td colSpan={6}>Rencana kumulatif (%)</td>
                    {weekPage.map((w) => <td key={w.index} className="print-num">{formatNumber(w.planCum, 1)}</td>)}
                  </tr>
                  <tr>
                    <td colSpan={6}>Revisi kumulatif (%)</td>
                    {weekPage.map((w) => <td key={w.index} className="print-num">{formatNumber(w.revisedCum, 1)}</td>)}
                  </tr>
                  <tr>
                    <td colSpan={6}>Aktual kumulatif (%)</td>
                    {weekPage.map((w) => <td key={w.index} className="print-num">{w.reported ? formatNumber(w.actualCum, 1) : "—"}</td>)}
                  </tr>
                  <tr>
                    <td colSpan={6}>Deviasi (pp)</td>
                    {weekPage.map((w) => <td key={w.index} className="print-num">{w.reported ? formatNumber(w.deviation, 1) : "—"}</td>)}
                  </tr>
                </>
              ) : null}
            </tbody>
          </table>
          {pageIdx === 0 ? (
            <p className="print-meta" style={{ marginTop: "3pt" }}>
              Bobot rencana per periode: {weekPage.map((w) => `${w.index}:${formatNumber(w.planPct, 1)}`).join(" · ")}.
              Milestone: {bundle.activities.filter((a) => a.milestone).length}. Aktivitas tanpa alokasi biaya tidak menambah bobot.
            </p>
          ) : null}
          {isCurve && pageIdx === weekPages.length - 1 ? <Signatures project={meta} roles={[["Disusun", estimator], ["Diperiksa", "Pengawas"], ["Disetujui", project.owner || "Pemilik"]]} /> : null}
        </div>
      ));
    });

    if (isCurve) {
      const W = 900;
      const H = 300;
      const padT = 16;
      const padB = 26;
      const padL = 42;
      const innerW = W - padL - 20;
      const innerH = H - padT - padB;
      const weeks = result.schedule.weeks;
      const sx = (i: number) => padL + (weeks.length > 1 ? (i * innerW) / (weeks.length - 1) : 0);
      const sy = (v: number) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
      const line = (sel: (w: (typeof weeks)[number]) => number) =>
        weeks.map((w, i) => `${i === 0 ? "M" : "L"}${sx(i).toFixed(1)} ${sy(sel(w)).toFixed(1)}`).join(" ");
      push("Kurva S — grafik", (
        <div>
          <p className="print-meta">Grafik mengikuti data distribusi pekerjaan pada tabel; bukan bentuk S buatan. Sumbu waktu sejajar minggu tabel.</p>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ border: "0.6pt solid #999", background: "#fff" }}>
            {[0, 20, 40, 60, 80, 100].map((t) => (
              <g key={t}>
                <line x1={padL} x2={W - 20} y1={sy(t)} y2={sy(t)} stroke="#ccc" strokeWidth={0.8} />
                <text x={padL - 6} y={sy(t) + 3} textAnchor="end" fontSize="9" fill="#444">{t}%</text>
              </g>
            ))}
            <path d={line((w) => w.planCum)} fill="none" stroke="#111" strokeWidth={2} />
            <path d={line((w) => w.revisedCum)} fill="none" stroke="#555" strokeWidth={1.4} strokeDasharray="6 3" />
            <path d={weeks.map((w,i)=>w.reported?`${weeks.slice(0,i).some(x=>x.reported)?"L":"M"}${sx(i).toFixed(1)} ${sy(w.actualCum).toFixed(1)}`:"").join(" ")} fill="none" stroke="#111" strokeWidth={2.6} />
            {weeks.map((w, i) => (
              <text key={w.index} x={sx(i)} y={H - 8} textAnchor="middle" fontSize="8" fill="#444">{w.index}</text>
            ))}
          </svg>
          <p className="print-meta">— rencana baseline · - - rencana revisi · ▬ aktual kumulatif hingga periode laporan · proyeksi dijelaskan pada tabel.</p>
        </div>
      ));
    }
  }

  if (code === "B2-03") {
    push(title, (
      <div>
        <table className="print-table">
          <tbody>
            <tr><th style={{ width: "30%" }}>Tanggal mulai</th><td>{tanggalIndonesia(project.startDate, true)}</td></tr>
            <tr><th>Hari kerja</th><td>{project.workDays.split(",").join(", ")} (minggu kerja 6 hari pada contoh)</td></tr>
            <tr><th>Hari libur</th><td>Belum dimasukkan pada proyek ini — tambahkan kalender libur nasional/daerah sebelum menerbitkan jadwal final.</td></tr>
            <tr><th>Shift</th><td>Shift tunggal; jam kerja menunggu data kontrak.</td></tr>
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "6pt" }}>Target dua minggu ke depan</p>
        <table className="print-table">
          <thead><tr><th>Minggu</th><th>Periode</th><th>Aktivitas</th><th style={{ textAlign: "right" }}>Target volume</th><th style={{ textAlign: "right" }}>Bobot rencana</th><th>Penanggung jawab</th></tr></thead>
          <tbody>
            {result.schedule.weeks.slice(0, 2).map((w) => (
              <tr key={w.index}>
                <td>{w.index}</td>
                <td>{tanggalIndonesia(w.start)} – {tanggalIndonesia(w.end)}</td>
                <td>{result.schedule.activities.filter((a) => w.index >= a.startWeek && w.index <= a.endWeek).map((a) => a.activity.name).join("; ")}</td>
                <td className="print-num">{result.schedule.activities.filter((a) => w.index >= a.startWeek && w.index <= a.endWeek).map((a) => a.items.map((x) => `${x.item.item.code}: ${formatNumber(x.plannedVolume, 2)}`).join(", ")).join("; ") || "—"}</td>
                <td className="print-num">{formatNumber(w.planPct, 2)}%</td>
                <td>(diisi)</td>
              </tr>
            ))}
            <BlankRows cols={6} count={3} />
          </tbody>
        </table>
      </div>
    ));
  }

  if (code === "B2-04") {
    push(title, (
      <div>
        <p className="print-meta">Kebutuhan dihitung dari volume terjadwal × koefisien AHSP. Tanggal diperlukan, waktu pengiriman, dan status menunggu data pengadaan.</p>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Sumber daya</th><th>Satuan</th><th style={{ textAlign: "right" }}>Kebutuhan</th><th>Diperlukan</th><th>Waktu kirim</th><th>Batas pesan</th><th>Pemasok</th><th>Status</th></tr></thead>
          <tbody>
            {result.resourceNeeds.map((r) => (
              <tr key={r.code}>
                <td>{r.code}</td><td>{r.name}</td><td>{r.unit}</td><td className="print-num">{formatNumber(r.quantity, 2)}</td>
                <td>(diisi)</td><td>(diisi)</td><td>(diisi)</td>
                <td>{bundle.resources.find((x) => x.code === r.code)?.supplier || "(diisi)"}</td><td>Belum dipesan</td>
              </tr>
            ))}
            <BlankRows cols={9} count={4} />
          </tbody>
        </table>
        <p className="print-meta">Kehilangan bahan tidak ditambahkan lagi bila sudah termasuk koefisien AHSP.</p>
      </div>
    ));
  }

  if (code === "B2-05") {
    push(title, (
      <div>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Sumber daya</th><th>Jenis</th><th>Satuan</th><th style={{ textAlign: "right" }}>Kebutuhan</th><th style={{ textAlign: "right" }}>Orang-hari</th><th>Catatan</th></tr></thead>
          <tbody>
            {result.resourceNeeds.map((r) => (
              <tr key={r.code}>
                <td>{r.code}</td><td>{r.name}</td><td>{r.kind}</td><td>{r.unit}</td>
                <td className="print-num">{formatNumber(r.quantity, 2)}</td>
                <td className="print-num">{r.kind === "tenaga" ? formatNumber(r.quantity, 2) : "—"}</td>
                <td>{r.kind === "tenaga" ? "Orang-hari, bukan jumlah orang hadir per hari" : r.kind === "alat" ? "Sewa alat" : "Pembelian bahan"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="print-meta">Histogram mingguan memerlukan kalender kerja dan produktivitas terverifikasi; tambahkan pada add-in setelah data tersedia.</p>
      </div>
    ));
  }

  if (code === "B2-06") {
    push(title, (
      <div>
        <p className="print-meta">Nilai prestasi per periode dihitung dari bobot baseline; uang muka, retensi, dan termin menunggu data kontrak.</p>
        <table className="print-table">
          <thead><tr><th>Termin</th><th>Cakupan</th><th style={{ textAlign: "right" }}>Nilai rencana</th><th style={{ textAlign: "right" }}>Uang muka</th><th style={{ textAlign: "right" }}>Retensi</th><th style={{ textAlign: "right" }}>Pembayaran</th><th>Status</th></tr></thead>
          <tbody>
            {result.schedule.weeks.filter((w) => w.reported || w.planPct > 0).slice(0, 10).map((w) => (
              <tr key={w.index}>
                <td>M{w.index}</td><td>{tanggalIndonesia(w.start)} – {tanggalIndonesia(w.end)}</td>
                <td className="print-num">{rupiah(w.planValue)}</td><td className="print-num">(kontrak)</td><td className="print-num">(kontrak)</td><td className="print-num">—</td><td>Belum ditagih</td>
              </tr>
            ))}
            <BlankRows cols={7} count={3} />
          </tbody>
        </table>
        <p className="print-meta">Dasar kontrak belum tersedia; angka pembayaran tidak dikarang. Pisahkan progres fisik, prestasi, tagihan, dan pengeluaran.</p>
      </div>
    ));
  }

  if (code === "B2-07") {
    push(title, (
      <div>
        <p style={{ marginBottom: "4pt", fontWeight: 700 }}>PAKET INTERNAL — jangan disertakan pada paket pemilik/penawaran.</p>
        <table className="print-table">
          <thead><tr><th>Kode</th><th>Uraian</th><th>Satuan</th><th style={{ textAlign: "right" }}>Volume</th><th style={{ textAlign: "right" }}>RAB/HSP</th><th style={{ textAlign: "right" }}>RAP aktual</th><th style={{ textAlign: "right" }}>Selisih</th></tr></thead>
          <tbody>
            {result.items.map((it) => (
              <tr key={it.item.id}>
                <td>{it.item.code}</td><td>{it.item.name}</td><td>{it.item.unit}</td>
                <td className="print-num">{formatNumber(it.usedVolume, 2)}</td>
                <td className="print-num">{rupiah(it.hsp)}</td>
                <td className="print-num">(diisi)</td>
                <td className="print-num">—</td>
              </tr>
            ))}
            <BlankRows cols={7} count={3} />
          </tbody>
        </table>
        <p className="print-meta">Biaya pelaksanaan aktual belum tersedia; selisih RAB-RAP baru dapat dihitung setelah RAP diisi.</p>
      </div>
    ));
  }

  if (code === "B2-08") {
    push(title, (
      <div>
        <table className="print-table">
          <thead><tr><th>No</th><th>Nomor gambar</th><th>Judul</th><th>Revisi</th><th>Tanggal</th><th>Status</th><th>Keterangan</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>Belum dibaca</td><td>Daftar sheet Revit belum diekspor pada pratinjau web</td><td>—</td><td>—</td><td>Tidak tersedia</td><td>Gunakan add-in Revit untuk membaca sheet proyek dan mengekspor hanya sheet yang tersedia.</td></tr>
            <BlankRows cols={7} count={8} />
          </tbody>
        </table>
        <p className="print-meta">Gambar yang belum ada ditandai; tidak ada sheet fiktif yang dicetak.</p>
      </div>
    ));
  }

  if (typeof FORM_DOCS[code] !== "undefined" && !["B3-12"].includes(code)) {
    const form = FORM_DOCS[code];
    push(title, (
      <div>
        <p>{form.intro}</p>
        <table className="print-table" style={{ marginTop: "4pt" }}>
          <thead><tr>{form.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {code === "B2-09" ? (
              result.items.slice(0, form.rows).map((it) => (
                <tr key={it.item.id}>
                  <td>{it.item.code}</td>
                  <td>{it.item.name}</td>
                  <td style={{ height: "18pt" }} />
                  <td />
                  <td />
                  <td />
                </tr>
              ))
            ) : (
              <BlankRows cols={form.columns.length} count={form.rows} />
            )}
          </tbody>
        </table>
        <p className="print-meta" style={{ marginTop: "4pt" }}>{form.note}</p>
        <Signatures project={meta} roles={form.signature} />
      </div>
    ));
  }

  if (code === "B3-12") {
    push(title, (
      <div>
        <p>Formulir manual O&amp;M dan garansi. Belum ada dokumen pemasok yang dilampirkan pada proyek ini.</p>
        <table className="print-table">
          <thead><tr><th>No</th><th>Peralatan/sistem</th><th>Dokumen</th><th>Nomor</th><th>Masa garansi</th><th>Berlaku sampai</th><th>Lampiran</th></tr></thead>
          <tbody><BlankRows cols={7} count={12} /></tbody>
        </table>
        <Signatures project={meta} roles={[["Pelaksana", "Site Manager"], ["Disetujui", project.owner || "Pemilik"]]} />
      </div>
    ));
  }

  // ---------- BUKU 3 data-driven ----------
  if (code === "B3-02" || code === "B3-03") {
    const label = code === "B3-02" ? "Laporan Mingguan" : "Laporan Bulanan";
    const reported = result.schedule.weeks.filter((w) => w.reported);
    push(label, (
      <div>
        <table className="print-table">
          <thead><tr><th>Periode</th><th style={{ textAlign: "right" }}>Rencana kum.</th><th style={{ textAlign: "right" }}>Aktual kum.</th><th style={{ textAlign: "right" }}>Deviasi (pp)</th><th style={{ textAlign: "right" }}>Nilai prestasi</th><th>Status</th></tr></thead>
          <tbody>
            {reported.map((w) => (
              <tr key={w.index}>
                <td>{code === "B3-02" ? `Minggu ${w.index}` : tanggalIndonesia(w.start)} — {tanggalIndonesia(w.end)}</td>
                <td className="print-num">{percent(w.planCum, 2)}</td>
                <td className="print-num">{percent(w.actualCum, 2)}</td>
                <td className="print-num">{formatNumber(w.deviation, 2)}</td>
                <td className="print-num">{rupiah(w.actualValue)}</td>
                <td>{w.deviation < -1 ? "Terlambat" : w.deviation > 1 ? "Lebih cepat" : "Sesuai"}</td>
              </tr>
            ))}
            {reported.length === 0 ? <tr><td colSpan={6}>Belum ada realisasi disetujui.</td></tr> : null}
          </tbody>
        </table>
        <p style={{ fontWeight: 700, marginTop: "6pt" }}>Realisasi volume per item (disetujui, tidak dihitung ganda)</p>
        <table className="print-table">
          <thead><tr><th>Item</th><th>Satuan</th><th style={{ textAlign: "right" }}>Volume acuan baseline</th><th style={{ textAlign: "right" }}>Kumulatif disetujui</th><th style={{ textAlign: "right" }}>Bobot item</th><th>Bukti</th></tr></thead>
          <tbody>
            {bundle.progress.filter((p) => p.status === "disetujui").map((p) => {
              const it = result.items.find((x) => x.item.id === p.itemId);
              const snap = baseline?.items.find((x) => x.id === p.itemId);
              return (
                <tr key={p.id}>
                  <td>{it?.item.code} · {it?.item.name}</td>
                  <td>{it?.item.unit}</td>
                  <td className="print-num">{formatNumber(snap?.volume ?? it?.usedVolume ?? 0, 2)}</td>
                  <td className="print-num">{formatNumber(p.volume, 2)}</td>
                  <td className="print-num">{percent(base > 0 ? ((snap?.value ?? it?.amount ?? 0) / base) * 100 : 0, 2)}</td>
                  <td>{p.evidence || "belum dilampirkan"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="print-meta">Perubahan geometri Revit tidak otomatis dianggap progres lapangan. Volume tambahan tidak dimasukkan diam-diam ke baseline.</p>
        <Signatures project={meta} roles={[["Disusun", "Site Engineer"], ["Diperiksa", "Pengawas"], ["Disetujui", project.owner || "Pemilik"]]} />
      </div>
    ));
  }

  if (code === "B3-04" || code === "B3-05") {
    const totalPrestasi = result.schedule.weeks.filter((w) => w.reported).pop()?.actualValue ?? 0;
    push(title, (
      <div>
        <table className="print-table">
          <thead><tr><th>No</th><th>Kode</th><th>Uraian</th><th>Sat</th><th style={{ textAlign: "right" }}>Volume kontrak</th><th style={{ textAlign: "right" }}>Kumulatif disetujui</th><th style={{ textAlign: "right" }}>HSP</th><th style={{ textAlign: "right" }}>Nilai prestasi</th></tr></thead>
          <tbody>
            {result.items.map((it, idx) => {
              const snap = baseline?.items.find((x) => x.id === it.item.id);
              const approved = bundle.progress.filter((p) => p.itemId === it.item.id && p.status === "disetujui").reduce((acc, p) => (p.isCumulative ? Math.max(acc, p.volume) : acc + p.volume), 0);
              if (approved <= 0) return null;
              return (
                <tr key={it.item.id}>
                  <td>{idx + 1}</td><td>{it.item.code}</td><td>{it.item.name}</td><td>{it.item.unit}</td>
                  <td className="print-num">{formatNumber(snap?.volume ?? it.usedVolume, 2)}</td>
                  <td className="print-num">{formatNumber(approved, 2)}</td>
                  <td className="print-num">{rupiah(snap&&snap.volume>0?snap.value/snap.volume:it.hsp)}</td>
                  <td className="print-num">{rupiah(approved * (snap&&snap.volume>0?snap.value/snap.volume:it.hsp))}</td>
                </tr>
              );
            })}
            <tr className="print-group-row"><td colSpan={7}>Nilai prestasi disetujui</td><td className="print-num">{rupiah(totalPrestasi)}</td></tr>
          </tbody>
        </table>
        {code === "B3-05" ? (
          <>
            <table className="print-table" style={{ marginTop: "6pt" }}>
              <tbody>
                <tr><th style={{ width: "35%" }}>Nilai prestasi fisik</th><td className="print-num">{rupiah(totalPrestasi)}</td></tr>
                <tr><th>Uang muka / pengembalian</th><td>(sesuai kontrak)</td></tr>
                <tr><th>Retensi</th><td>(sesuai kontrak)</td></tr>
                <tr><th>Denda keterlambatan</th><td>(sesuai kontrak)</td></tr>
                <tr><th>Pajak dan potongan</th><td>(sesuai kontrak)</td></tr>
                <tr><th>Jumlah dibayar</th><td>(diisi setelah persetujuan)</td></tr>
              </tbody>
            </table>
            <p className="print-meta">Sertifikat ini belum diterbitkan; angka pembayaran tidak dikarang dan menunggu ketentuan kontrak.</p>
          </>
        ) : (
          <p className="print-meta">Opname bersama: volume diukur dan disetujui bersama. Periksa bukti pada register realisasi.</p>
        )}
        <Signatures project={meta} roles={[["Pelaksana", project.consultant || "Penyedia"], ["Pengawas", "Konsultan pengawas"], ["Pemilik", project.owner || "PPK"]]} />
      </div>
    ));
  }

  if (code === "B3-09") {
    push(title, (
      <div>
        <table className="print-table">
          <thead><tr><th>No</th><th>Item</th><th>Volume baseline</th><th>Volume aktif</th><th style={{ textAlign: "right" }}>Δ volume</th><th style={{ textAlign: "right" }}>Δ biaya</th><th>Alasan</th><th>Persetujuan</th></tr></thead>
          <tbody>
            {result.items.map((it) => {
              const snap = baseline?.items.find((x) => x.id === it.item.id);
              const dv = it.usedVolume - (snap?.volume ?? 0);
              const dc = it.amount - (snap?.value ?? 0);
              if (Math.abs(dv) < 0.0001 && Math.abs(dc) < 0.01) return null;
              return (
                <tr key={it.item.id}>
                  <td>{it.item.id}</td><td>{it.item.code} · {it.item.name}</td>
                  <td className="print-num">{formatNumber(snap?.volume ?? 0, 2)}</td>
                  <td className="print-num">{formatNumber(it.usedVolume, 2)}</td>
                  <td className="print-num">{formatNumber(dv, 2)}</td>
                  <td className="print-num">{rupiah(dc)}</td>
                  <td>{it.item.overrideReason || (it.mode === "gabungan" ? "Perubahan kontribusi model/manual pada revisi kerja" : "—")}</td>
                  <td>Diusulkan</td>
                </tr>
              );
            })}
            {result.items.every((it) => {
              const snap = baseline?.items.find((x) => x.id === it.item.id);
              return Math.abs(it.usedVolume - (snap?.volume ?? it.usedVolume)) < 0.0001;
            }) ? <tr><td colSpan={8}>Belum ada perubahan terhadap baseline.</td></tr> : null}
          </tbody>
        </table>
        <p className="print-meta">Perubahan yang masih diusulkan ditampilkan terpisah dan belum mengubah nilai kontrak.</p>
        <Signatures project={meta} roles={[["Diusulkan", "Site Engineer"], ["Diperiksa", "Pengawas"], ["Disetujui", project.owner || "Pemilik"]]} />
      </div>
    ));
  }

  if (sheets.length === 0) {
    push(title, (
      <div>
        <p>Dokumen ini belum memiliki penyaji khusus pada pratinjau web. Gunakan halaman data proyek terkait atau lengkapi melalui add-in Revit.</p>
        <table className="print-table">
          <tbody>
            <tr><th style={{ width: "30%" }}>Proyek</th><td>{project.name}</td></tr>
            <tr><th>Kode dokumen</th><td>{code}</td></tr>
            <tr><th>Status data</th><td>{project.dataStatus}</td></tr>
            <tr><th>Jumlah item</th><td>{result.items.length}</td></tr>
            <tr><th>Nilai RAB</th><td>{rupiah(result.rab.total)}</td></tr>
          </tbody>
        </table>
      </div>
    ));
  }

  return (
    <div style={{ background: "#e9e6de", minHeight: "100vh", paddingBottom: "24px" }}>
      <style dangerouslySetInnerHTML={{ __html: `@media print { @page { size: ${paper === "A3" ? "A3 landscape" : "A4 portrait"}; margin: 14mm 12mm 14mm 16mm; } }` }} />
      <div className="no-print" style={{ background: "#0d3b3f", color: "#fff", padding: "10px 16px", display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <p style={{ fontSize: "12px", fontWeight: 700, margin: 0 }}>{code} · {title}</p>
          <p style={{ fontSize: "10.5px", margin: 0, opacity: 0.75 }}>
            {project.name} · Rev.{project.revNo} · {paper === "A3" ? "A3 lanskap" : "A4 portrait"} · pratinjau aktual per halaman
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          <Link href={`/proyek/${project.id}/dokumen`} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.4)", color: "#fff", borderRadius: "8px", padding: "6px 10px", fontSize: "12px" }}>
            ← Dokumen
          </Link>
          <a download href={`/api/proyek/${project.id}/ekspor/${code}.xlsx${publication?`?terbit=${publication}`:""}`} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.4)", color: "#fff", borderRadius: "8px", padding: "6px 10px", fontSize: "12px" }}>
            Unduh XLSX
          </a>
          <PrintButton />
        </div>
      </div>
      <div className="print-page" data-publikasi={publication??"kerja"} data-kode={code} style={{ width: paper === "A3" ? "420mm" : "210mm", maxWidth: "100%", margin: "16px auto", padding: paper === "A3" ? "12mm" : "16mm 14mm", boxShadow: "0 8px 30px rgba(0,0,0,0.12)" }}>
        {sheets.map((s, i) => (
          <Sheet key={`${s.title}-${i}`} project={meta} code={code} title={s.title} subtitle={def?.note} index={i + 1} total={sheets.length} continued={i > 0 && s.title.includes("lanjutan")}>
            {s.body}
          </Sheet>
        ))}
      </div>
    </div>
  );
}

function FragmentRows({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
