import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { getProjectResult } from "@/lib/queries";
import { Badge, Card, Note, SectionTitle, Stat } from "@/components/ui";
import { formatNumber, percent, rupiah, terbilang } from "@/lib/format";
import type { BaselineSnapshot } from "@/lib/calc";

export const dynamic = "force-dynamic";

export default async function RabPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await getProjectResult(Number(id));
  if (!loaded) notFound();
  const { bundle, result } = loaded;
  const project = bundle.project;
  const baseline = result.baseline?.snapshot as BaselineSnapshot | undefined;
  const baselineValues = new Map<number, number>();
  const baselineVolumes = new Map<number, number>();
  if (baseline) {
    for (const it of baseline.items) {
      baselineValues.set(it.id, it.value);
      baselineVolumes.set(it.id, it.volume);
    }
  }
  const backupTotal = result.items.reduce((acc, it) => acc + it.amount, 0);
  const documentLinks = [
    { code: "B1-04", label: "Rekapitulasi RAB" },
    { code: "B1-05", label: "RAB terperinci" },
    { code: "B1-06", label: "BOQ tanpa harga" },
    { code: "B1-07", label: "Backup volume" },
    { code: "B1-08", label: "AHSP" },
    { code: "B1-09", label: "Daftar HSP" },
    { code: "B1-10", label: "Daftar HSD" },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          eyebrow="Langkah 3"
          title="RAB, Engineer's Estimate, dan rekapitulasi"
          description="Rekap dari item terbawah ke subkelompok, kelompok, dan total proyek. Komponen profil dihitung satu kali dengan dasar yang dinyatakan."
          actions={
            <>
              <Link href={`/cetak/${project.id}/B1-04`} className="btn btn-primary">Pratinjau cetak</Link>
              <a download href={`/api/proyek/${project.id}/ekspor/B1-05.xlsx`} className="btn">Unduh XLSX</a>
            </>
          }
        />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Stat label="Biaya langsung" value={rupiah(result.rab.direct)} hint={`${result.items.length} item · ${result.rab.groups.length} kelompok`} />
          <Stat label="Biaya umum + keuntungan" value={rupiah(result.rab.overhead + result.rab.profit)} hint={`${formatNumber(project.overheadPct, 2)}% + ${formatNumber(project.profitPct, 2)}% dari langsung`} />
          <Stat label="SMKK" value={rupiah(result.rab.smkk)} hint={`${formatNumber(project.smkkPct, 2)}% dari langsung`} />
          <Stat label="Pajak" value={rupiah(result.rab.tax)} hint={`${formatNumber(project.taxPct, 2)}% dari subtotal`} />
          <Stat label="Nilai akhir" value={rupiah(result.rab.total)} tone="teal" hint={`Pembulatan ${rupiah(result.rab.rounding)}`} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {documentLinks.map((d) => (
            <Link key={d.code} href={`/cetak/${project.id}/${d.code}`} className="btn !text-[11px]">{d.code} · {d.label}</Link>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.65fr_1fr]">
        <Card padded={false}>
          <div className="border-b border-line px-4 py-3">
            <p className="eyebrow">RAB terperinci</p>
            <p className="text-[13px] font-semibold">Per kelompok WBS dengan subtotal</p>
          </div>
          <div className="scroll-x">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th className="min-w-[240px]">Uraian pekerjaan</th>
                  <th>Satuan</th>
                  <th className="t-right">Volume</th>
                  <th className="t-right">HSP</th>
                  <th className="t-right">Jumlah</th>
                  <th className="t-right">Bobot</th>
                  <th>Sumber</th>
                </tr>
              </thead>
              <tbody>
                {result.rab.groups.map((group) => (
                  <Fragment key={group.key}>
                    <tr className="!bg-[#f1efe8]">
                      <td colSpan={5} className="text-[11.5px] font-bold uppercase tracking-wide text-ink-soft">{group.key} · {group.label}</td>
                      <td className="t-right num font-bold">{rupiah(group.subtotal)}</td>
                      <td className="t-right num">{percent(result.rab.direct > 0 ? (group.subtotal / result.rab.direct) * 100 : 0, 2)}</td>
                      <td />
                    </tr>
                    {group.items.map((it) => {
                      const baseValue = baselineValues.get(it.item.id);
                      const diff = baseline ? it.amount - (baseValue ?? 0) : 0;
                      return (
                        <tr key={it.item.id}>
                          <td className="num whitespace-nowrap font-medium">{it.item.code}</td>
                          <td>
                            {it.item.name}
                            <span className="block text-[10px] text-ink-soft">
                              {it.item.location} · metode {it.item.method} · {it.contributors.filter((c) => c.kind === "revit").length} kontribusi model + {it.contributors.filter((c) => c.kind !== "revit").length} rincian manual
                            </span>
                          </td>
                          <td>{it.item.unit}</td>
                          <td className="t-right num"><Link className="quantity-btn" href={`/proyek/${project.id}/volume?item=${it.item.id}`}>{formatNumber(it.usedVolume, 2)}</Link></td>
                          <td className="t-right num">{it.hsp > 0 ? rupiah(it.hsp) : <span className="text-[var(--color-warn)]">Perlu diperiksa</span>}</td>
                          <td className="t-right num font-semibold">{rupiah(it.amount)}</td>
                          <td className="t-right num">{percent(result.rab.direct > 0 ? (it.amount / result.rab.direct) * 100 : 0, 2)}</td>
                          <td className="text-[10px]">
                            <Badge tone={it.mode === "revit" ? "teal" : it.mode === "gabungan" ? "ok" : it.mode === "ganti" ? "warn" : "neutral"}>{it.mode}</Badge>
                            {baseline ? (
                              <span className={`num mt-0.5 block ${Math.abs(diff) > 0.01 ? "font-semibold text-[var(--color-warn)]" : "text-ink-soft"}`}>
                                {diff === 0 ? "sama" : `${diff > 0 ? "+" : "−"}${rupiah(Math.abs(diff))}`} vs baseline
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} className="t-right text-[11px] font-bold uppercase tracking-wide">Jumlah biaya langsung</td>
                  <td className="t-right num text-[13px] font-bold">{rupiah(result.rab.direct)}</td>
                  <td className="t-right num">100,00%</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionTitle eyebrow="Rekap" title="Rekapitulasi biaya" />
            <table className="w-full text-[12px]">
              <tbody>
                {result.rab.groups.map((g) => (
                  <tr key={g.key} className="border-b border-line/60">
                    <td className="py-1.5">{g.key} · {g.label}</td>
                    <td className="t-right num py-1.5">{rupiah(g.subtotal)}</td>
                  </tr>
                ))}
                <tr className="border-b border-line/60 font-semibold">
                  <td className="py-1.5">A. Jumlah biaya langsung</td>
                  <td className="t-right num py-1.5">{rupiah(result.rab.direct)}</td>
                </tr>
                <tr><td className="py-1">B. Biaya umum ({formatNumber(project.overheadPct, 2)}%)</td><td className="t-right num">{rupiah(result.rab.overhead)}</td></tr>
                <tr><td className="py-1">C. Keuntungan ({formatNumber(project.profitPct, 2)}%)</td><td className="t-right num">{rupiah(result.rab.profit)}</td></tr>
                <tr><td className="py-1">D. Biaya penerapan SMKK ({formatNumber(project.smkkPct, 2)}%)</td><td className="t-right num">{rupiah(result.rab.smkk)}</td></tr>
                <tr className="border-t border-line font-semibold"><td className="py-1.5">E. Subtotal (A+B+C+D)</td><td className="t-right num">{rupiah(result.rab.subtotal)}</td></tr>
                <tr><td className="py-1">F. Pajak ({formatNumber(project.taxPct, 2)}%)</td><td className="t-right num">{rupiah(result.rab.tax)}</td></tr>
                <tr><td className="py-1">G. Pembulatan (Rp{formatNumber(project.roundingStep, 0)})</td><td className="t-right num">{rupiah(result.rab.rounding)}</td></tr>
                <tr className="border-t-2 border-[var(--color-teal)] font-bold">
                  <td className="py-2">Nilai akhir (E+F+G)</td>
                  <td className="t-right num py-2 text-[14px]">{rupiah(result.rab.total)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-2 rounded bg-[#f2f7f6] px-2 py-1.5 text-[11px] italic leading-relaxed text-[#0d3b3f]">{terbilang(result.rab.total)}</p>
            <div className="mt-2 space-y-1 text-[10.5px] text-ink-soft">
              <p>Rekonsiliasi: backup volume {rupiah(backupTotal)} = biaya langsung {rupiah(result.rab.direct)} = rekap {rupiah(result.rab.direct)}. Selisih {rupiah(backupTotal - result.rab.direct)}.</p>
              <p>Urutan pembulatan: komponen AHSP → HSP → jumlah item → subtotal kelompok → langsung → persentase → pajak → pembulatan akhir.</p>
              <p>Data harga: {project.dataStatus}. Estimasi ini bukan HPS resmi dan tidak otomatis dianggap sebagai dokumen pengadaan.</p>
            </div>
          </Card>

          <Card>
            <SectionTitle eyebrow="Perbandingan" title="Baseline vs revisi kerja" description="Selisih ditampilkan terbuka; baseline tidak ditimpa." />
            {result.baseline ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Baseline" value={rupiah(result.schedule.totalBase)} hint={result.baseline.label} />
                  <Stat label="Revisi aktif" value={rupiah(result.rab.direct)} tone="teal" hint={`Selisih ${rupiah(result.rab.direct - result.schedule.totalBase)}`} />
                </div>
                <table className="mt-2 grid-table">
                  <thead><tr><th>Item</th><th className="t-right">Baseline</th><th className="t-right">Aktif</th><th className="t-right">Δ</th></tr></thead>
                  <tbody>
                    {result.items.map((it) => {
                      const base = baselineValues.get(it.item.id) ?? 0;
                      const delta = it.amount - base;
                      if (Math.abs(delta) < 0.01) return null;
                      return (
                        <tr key={`cmp-${it.item.id}`}>
                          <td>{it.item.code} · {it.item.name.slice(0, 32)}…</td>
                          <td className="t-right num">{rupiah(base)}</td>
                          <td className="t-right num">{rupiah(it.amount)}</td>
                          <td className="t-right num font-semibold text-[var(--color-warn)]">{delta > 0 ? "+" : "−"}{rupiah(Math.abs(delta))}</td>
                        </tr>
                      );
                    })}
                    {result.items.every((it) => Math.abs(it.amount - (baselineValues.get(it.item.id) ?? 0)) < 0.01) ? (
                      <tr><td colSpan={4}>Tidak ada perbedaan nilai terhadap baseline.</td></tr>
                    ) : null}
                  </tbody>
                </table>
                <p className="mt-1 text-[10.5px] text-ink-soft">
                  Volume baseline cat {formatNumber(baselineVolumes.get(result.items.find((it) => it.analysis?.analysis.name.toLowerCase().includes("pengecatan"))?.item.id ?? -1) ?? 0, 2)} m² — dipakai sebagai pembagi progres agar perubahan desain tidak dianggap progres lapangan.
                </p>
              </>
            ) : (
              <Note tone="warn">Baseline belum ditetapkan. Buka halaman Jadwal &amp; Kurva S untuk menetapkan rencana awal yang disetujui.</Note>
            )}
          </Card>

          <Card>
            <SectionTitle eyebrow="Paket" title="Ekspor data" />
            <ul className="space-y-1.5 text-[11.5px]">
              {documentLinks.map((d) => (
                <li key={d.code} className="flex items-center justify-between gap-2">
                  <span>{d.code} · {d.label}</span>
                  <span className="flex gap-1">
                    <Link href={`/cetak/${project.id}/${d.code}`} className="btn !py-0.5 !px-2 !text-[10.5px]">PDF</Link>
                    <a download href={`/api/proyek/${project.id}/ekspor/${d.code}.xlsx`} className="btn !py-0.5 !px-2 !text-[10.5px]">XLSX</a>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-soft">
              PDF dihasilkan dari halaman cetak ber-vektor dengan pemilih printer/&quot;Simpan sebagai PDF&quot;. Paket
              tanpa harga menghasilkan berkas baru dari data yang diizinkan, tanpa kolom HSP/jumlah.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
