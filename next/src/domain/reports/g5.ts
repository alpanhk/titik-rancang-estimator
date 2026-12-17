// G5 Dokumen60 (ID 34–43) — laporan pengendalian biaya dari satu sumber data proyek.
// Sumber tunggal: compute()/summarize() + activities/effectiveProgressMap/actualCostAt (compute.ts)
// dan cumulativeOpname/earnedValue (integration.ts). Uang (Rp) boleh dijumlah; persen tidak pernah dijumlah.
// Input hilang -> blockers + petunjuk, tidak mengarang angka. Sel turunan memakai scl/pcell/dcell/pctcell kontraktual.
import { activities, clampPct, reportWeekOf } from "../compute";
import { cumulativeOpname, earnedValue } from "../integration";
import { dcell, doc, heldSection, num, pcell, pctcell, pctOf, scl, sumOf } from "./contract";
import type { ReportBuilder, ReportCtx, Section } from "./contract";

const amt = (v: unknown): number => (typeof v === "number" && isFinite(v) ? v : 0);
const Wof = (ctx: ReportCtx): number => reportWeekOf(ctx.p, ctx.week);
const lastWeek = (ctx: ReportCtx): number => Math.max(0, Math.floor(Wof(ctx)));
const weeksTo = (ctx: ReportCtx): number[] => Array.from({ length: lastWeek(ctx) + 1 }, (_, i) => i);
const leavesAt = (ctx: ReportCtx, week: number) => activities(ctx.p, week).filter((a) => !a.summary);
const leafTotalAt = (ctx: ReportCtx, week: number): number => sumOf(leavesAt(ctx, week).map((a) => a.row.total));
const signOf = (ctx: ReportCtx): string | undefined => (ctx.p.info.pemilik?.trim() ? ctx.p.info.pemilik : undefined);
const actLabel = (ctx: ReportCtx, id: string): string => {
  const r = ctx.c.byId.get(id);
  return r ? `${id} — ${r.name}` : `${id} — (tidak dikenal di RAB)`;
};
const legacyIdsAt = (ctx: ReportCtx, week: number): string[] =>
  leavesAt(ctx, week).filter((a) => a.progSource === "legacy").map((a) => a.id);
const legacyTrace = (ctx: ReportCtx): string[] => {
  const ids = legacyIdsAt(ctx, Wof(ctx));
  return ids.length
    ? [`Fallback legacy: aktivitas ${ids.join(", ")} pada minggu laporan memakai p.prog lama (progSource "legacy" dari effectiveProgressMap), bukan entri opname — angka progresnya tetap ditampilkan apa adanya.`]
    : [];
};
const actualEntriesOf = (ctx: ReportCtx) => ctx.p.commercial?.actualEntries ?? [];
const actualAt = (ctx: ReportCtx, week: number): number =>
  sumOf(actualEntriesOf(ctx).filter((x) => amt(x.week) === week && num(x.week) != null).map((x) => amt(x.amount)));
const actualUpTo = (ctx: ReportCtx, week: number): number =>
  sumOf(actualEntriesOf(ctx).filter((x) => num(x.week) != null && x.week <= week).map((x) => amt(x.amount)));
const actualInRange = (ctx: ReportCtx, lo: number, hi: number): number =>
  sumOf(actualEntriesOf(ctx).filter((x) => num(x.week) != null && x.week >= lo && x.week <= hi).map((x) => amt(x.amount)));
const termsOf = (ctx: ReportCtx) => ctx.p.commercial?.terms ?? [];
const paymentsOf = (ctx: ReportCtx) => ctx.p.commercial?.payments ?? [];
const opnameOf = (ctx: ReportCtx) => ctx.p.commercial?.opname ?? [];
const noLeavesMsg =
  "Belum ada aktivitas terjadwal (activities daun kosong) — buat jadwal dari WBS RAB di panel Jadwal/Planning & CPM agar progres dan biaya dapat dilaporkan.";

// ---------- 34 Laporan harian mingguan bulanan ----------
const b34: ReportBuilder = (ctx) => {
  const last = lastWeek(ctx);
  const dailyMsg =
    "Belum ada catatan harian di model (data tersimpan mingguan) — isi opname mingguan di Pengendalian Biaya; laporan harian ditahan.";
  const weeklyRows = weeksTo(ctx).map((w) => {
    const cum = cumulativeOpname(ctx.p, w);
    const bac = leafTotalAt(ctx, w);
    return [w, pctcell(pctOf(cum, bac), 2, 3), cum, bac, actualAt(ctx, w), actualUpTo(ctx, w)];
  });
  const weekly: Section = {
    title: `Mingguan (minggu 0 s.d. ${last})`,
    columns: [
      { label: "Minggu", kind: "num", width: 70 },
      { label: "Progres fisik (%)", kind: "pct", width: 120 },
      { label: "Opname kumulatif (Rp)", kind: "money", width: 150 },
      { label: "Nilai kontrak daun (Rp)", kind: "money", width: 150 },
      { label: "Biaya aktual minggu ini (Rp)", kind: "money", width: 165 },
      { label: "Biaya aktual kumulatif (Rp)", kind: "money", width: 170 },
    ],
    rows: weeklyRows,
  };
  const monthlyRows: Section["rows"] = [];
  for (let start = 0; start <= last; start += 4) {
    const end = Math.min(start + 3, last);
    const cum = cumulativeOpname(ctx.p, end);
    const bac = leafTotalAt(ctx, end);
    monthlyRows.push([
      `Bulan ${start / 4 + 1}`,
      `${start}–${end}`,
      pctcell(pctOf(cum, bac), 3, 4),
      cum,
      bac,
      actualInRange(ctx, start, end),
      actualUpTo(ctx, end),
    ]);
  }
  const monthly: Section = {
    title: "Bulanan (minggu 0–3 = Bulan 1, 4–7 = Bulan 2, dst.)",
    columns: [
      { label: "Bulan", kind: "text", width: 90 },
      { label: "Rentang minggu", kind: "text", width: 110 },
      { label: "Progres fisik akhir bulan (%)", kind: "pct", width: 150 },
      { label: "Opname kumulatif akhir bulan (Rp)", kind: "money", width: 180 },
      { label: "Nilai kontrak daun (Rp)", kind: "money", width: 150 },
      { label: "Biaya aktual bulan (Rp)", kind: "money", width: 150 },
      { label: "Biaya aktual kumulatif (Rp)", kind: "money", width: 170 },
    ],
    rows: monthlyRows,
    foot: [["Jumlah biaya aktual s.d. minggu laporan", null, null, null, null, scl(actualUpTo(ctx, last), 5), null]],
  };
  const blockers = [dailyMsg];
  if (!leavesAt(ctx, Wof(ctx)).length) blockers.push(noLeavesMsg);
  return doc(ctx, "34", "Laporan harian mingguan bulanan", "Pengendalian",
    "Laporan berkala mingguan dan bulanan dari opname, progres, dan biaya aktual bertanggal dengan harian ditahan karena data tersimpan mingguan.",
    [weekly, monthly, heldSection("Harian — Ditahan", dailyMsg)],
    {
      blockers,
      signRole: signOf(ctx),
      traces: [
        `Mingguan 0..${last}: progres fisik % berbobot biaya dari activities(p,w) daun (prog terpadu effectiveProgressMap atas nilai total daun); opname kumulatif Rp dari cumulativeOpname(p,w) di integration.ts — bukan penjumlahan entri opname mentah.`,
        "Biaya aktual mingguan hanya dari commercial.actualEntries bertanggal (minggu ini = entri berminggu itu, kumulatif = entri ≤ minggu itu); p.act legacy tak bertanggal tidak dialokasikan ke minggu mana pun pada laporan ini.",
        "Bulanan mengelompokkan minggu 0–3 sebagai Bulan 1, 4–7 sebagai Bulan 2, dan seterusnya; fisik/opname adalah posisi akhir bulan sedangkan biaya adalah jumlah entri di dalam bulan.",
        ...legacyTrace(ctx),
      ],
    });
};

// ---------- 35 Opname ----------
const b35: ReportBuilder = (ctx) => {
  const title = "Opname";
  const purpose = "Register opname per aktivitas dan minggu beserta nilai kumulatifnya pada minggu laporan.";
  const entries = opnameOf(ctx);
  if (!entries.length) {
    const msg =
      "Belum ada opname mingguan di commercial.opname — isi opname per aktivitas di Pengendalian Biaya (tab Opname & termin) pada atau sebelum minggu laporan.";
    return doc(ctx, "35", title, "Pengendalian", purpose, [heldSection("Register Opname — Ditahan", msg)], {
      blockers: [msg],
      signRole: signOf(ctx),
      traces: ["commercial.opname kosong/tidak ada; tidak ada register opname yang dapat ditampilkan dan tidak ada angka yang dikarang."],
    });
  }
  const sorted = [...entries].sort(
    (a, b) => amt(a.week) - amt(b.week) || String(a.activityId).localeCompare(String(b.activityId)) || String(a.id).localeCompare(String(b.id)),
  );
  const registerRows = sorted.map((x) => {
    const row = ctx.c.byId.get(x.activityId);
    const dasar = row ? row.total : null;
    const pctRaw = num(x.pct);
    const clamped = pctRaw == null ? null : clampPct(pctRaw);
    const fraksi = clamped == null ? null : clamped / 100;
    const nilai = dasar != null && fraksi != null ? dasar * fraksi : null;
    return [
      amt(x.week),
      actLabel(ctx, x.activityId),
      x.id ?? "",
      dasar ?? "—",
      fraksi ?? "—",
      nilai == null ? "—" : pcell(nilai, 3, 4),
      pctcell(clamped != null && dasar != null && dasar > 0 ? clamped : null, 5, 3),
      x.note ?? "",
    ];
  });
  const register: Section = {
    title: "Register opname per aktivitas + minggu",
    note: "Nilai opname satu baris = nilai aktivitas × fraksi opname entri itu; baris register adalah potret kumulatif per aktivitas sehingga tidak dijumlahkan menjadi satu total.",
    columns: [
      { label: "Minggu", kind: "num", width: 70 },
      { label: "Aktivitas", kind: "text", width: 200 },
      { label: "ID entri", kind: "text", width: 110 },
      { label: "Nilai aktivitas (Rp)", kind: "money", width: 140 },
      { label: "Opname (fraksi)", kind: "num", width: 110 },
      { label: "Nilai opname (Rp)", kind: "money", width: 140 },
      { label: "Opname (%)", kind: "pct", width: 100 },
      { label: "Catatan", kind: "text", width: 160 },
    ],
    rows: registerRows,
  };
  const cumRows = weeksTo(ctx).map((w) => {
    const cum = cumulativeOpname(ctx.p, w);
    const bac = leafTotalAt(ctx, w);
    const cnt = entries.filter((x) => num(x.week) != null && x.week <= w).length;
    return [w, cum, bac, pctcell(pctOf(cum, bac), 1, 2), cnt];
  });
  const cumSection: Section = {
    title: `Kumulatif opname per minggu (0 s.d. ${lastWeek(ctx)})`,
    columns: [
      { label: "Minggu", kind: "num", width: 70 },
      { label: "Opname kumulatif (Rp)", kind: "money", width: 160 },
      { label: "Nilai kontrak daun (Rp)", kind: "money", width: 150 },
      { label: "Fisik dari opname (%)", kind: "pct", width: 140 },
      { label: "Entri opname ≤ minggu (entri)", kind: "num", width: 150 },
    ],
    rows: cumRows,
  };
  const unknown = [...new Set(entries.filter((x) => !ctx.c.byId.get(x.activityId)).map((x) => x.activityId))];
  const future = entries.filter((x) => num(x.week) != null && x.week > lastWeek(ctx)).length;
  return doc(ctx, "35", title, "Pengendalian", purpose, [register, cumSection], {
    signRole: signOf(ctx),
    traces: [
      "Register dari commercial.opname apa adanya (urutan minggu, aktivitas, ID); % ditampilkan setelah clampPct sesuai resolver effectiveProgressMap di compute.ts, nilai = pcell(nilai aktivitas, fraksi opname).",
      "Kumulatif per minggu dari cumulativeOpname(p,w) (integration.ts): Σ daun nilai total × prog terpadu/100 pada minggu itu, termasuk fallback legacy untuk aktivitas tanpa opname ≤ minggu.",
      ...legacyTrace(ctx),
      ...(unknown.length ? [`Entri opname dengan activityId tak dikenal di RAB: ${unknown.join(", ")} — nilai aktivitasnya "—" dan tidak ikut kumulatif opname daun.`] : []),
      ...(future ? [`${future} entri opname berminggu setelah minggu laporan ikut tercatat di register tetapi tidak masuk kumulatif ≤ minggu laporan.`] : []),
    ],
  });
};

// ---------- 36 MC 0 dan 100 persen ----------
const b36: ReportBuilder = (ctx) => {
  const contract = ctx.sum.a;
  const sorted = termsOf(ctx)
    .map((t, i) => ({ t, i }))
    .sort((a, b) => amt(a.t.week) - amt(b.t.week) || a.i - b.i)
    .map(({ t }) => t);
  const cumGross = sumOf(sorted.map((t) => amt(t.gross)));
  const cumNet = sumOf(sorted.map((t) => amt(t.net)));
  const complete = contract > 0 && Math.abs(cumGross - contract) <= Math.max(1, contract * 1e-9);
  const lastTerm = sorted[sorted.length - 1];
  const rows: Section["rows"] = [
    ["MC 0%", "Posisi awal sebelum termin pertama; terbayar Rp0", "—", 0, contract, pctcell(contract > 0 ? 0 : null, 3, 4), 0],
  ];
  if (complete && lastTerm) {
    rows.push([
      "MC 100%",
      `Termin terakhir ${lastTerm.name} (${lastTerm.id}) minggu ${amt(lastTerm.week)}; kumulatif gross = nilai kontrak awal`,
      amt(lastTerm.week),
      cumGross,
      contract,
      pctcell(pctOf(cumGross, contract), 3, 4),
      cumNet,
    ]);
  }
  const section: Section = {
    title: "Posisi MC dari termin nyata",
    columns: [
      { label: "Tahap", kind: "text", width: 90 },
      { label: "Keterangan", kind: "text", width: 320 },
      { label: "Minggu acuan", kind: "num", width: 100 },
      { label: "Gross kumulatif (Rp)", kind: "money", width: 150 },
      { label: "Nilai kontrak awal (Rp)", kind: "money", width: 160 },
      { label: "Kumulatif terhadap kontrak (%)", kind: "pct", width: 170 },
      { label: "Neto kumulatif termin (Rp)", kind: "money", width: 170 },
    ],
    rows,
  };
  const incompleteMsg =
    contract <= 0
      ? "MC 100% ditahan — nilai kontrak awal (sum.a) belum positif sehingga kelengkapan termin ke 100% tidak dapat dinyatakan."
      : `MC 100% ditahan — kumulatif gross termin Rp${cumGross} belum sama dengan nilai kontrak awal Rp${contract} (summarize().a); buat/terbitkan termin sampai kumulatif gross = nilai kontrak.`;
  const sections: Section[] = complete ? [section] : [section, heldSection("MC 100% — Ditahan", incompleteMsg)];
  return doc(ctx, "36", "MC 0 dan 100 persen", "Pengendalian",
    "Posisi awal MC 0% dan MC 100% dari termin nyata terhadap nilai kontrak awal.",
    sections,
    {
      blockers: complete ? [] : [incompleteMsg],
      terbilang: complete ? cumGross : null,
      signRole: signOf(ctx),
      traces: [
        `Nilai kontrak awal dari summarize().a (= compute().total proyek, Rp${contract}); MC 0% adalah posisi awal nol sebelum termin pertama dengan terbayar Rp0.`,
        sorted.length
          ? `Termin nyata commercial.terms terurut minggu: pertama ${sorted[0].name} (${sorted[0].id}) minggu ${amt(sorted[0].week)}, terakhir ${lastTerm.name} (${lastTerm.id}) minggu ${amt(lastTerm.week)}; Σ gross Rp${cumGross}, Σ neto Rp${cumNet} dari field tersimpan.`
          : "commercial.terms kosong — tidak ada termin nyata; MC 100% tidak dibuat dari tebakan.",
      ],
    });
};

// ---------- 37 Progres fisik keuangan ----------
const b37: ReportBuilder = (ctx) => {
  const rows = weeksTo(ctx).map((w) => {
    const ev = earnedValue(ctx.p, w);
    return [w, ev.bac, ev.pv, ev.ev, ev.ac, pctcell(pctOf(ev.ev, ev.bac), 3, 1), pctcell(pctOf(ev.ac, ev.bac), 4, 1)];
  });
  const section: Section = {
    title: `Progres fisik dan keuangan per minggu (0 s.d. ${lastWeek(ctx)})`,
    columns: [
      { label: "Minggu", kind: "num", width: 70 },
      { label: "BAC / RAP (Rp)", kind: "money", width: 140 },
      { label: "PV (Rp)", kind: "money", width: 130 },
      { label: "EV (Rp)", kind: "money", width: 130 },
      { label: "AC (Rp)", kind: "money", width: 130 },
      { label: "Fisik (%)", kind: "pct", width: 100 },
      { label: "Keuangan (%)", kind: "pct", width: 110 },
    ],
    rows,
  };
  const blockers = leavesAt(ctx, Wof(ctx)).length ? [] : [noLeavesMsg];
  return doc(ctx, "37", "Progres fisik keuangan", "Pengendalian",
    "Perbandingan progres fisik dari nilai terlaksana dan progres keuangan dari biaya aktual terhadap BAC per minggu.",
    [section],
    {
      blockers,
      signRole: signOf(ctx),
      traces: [
        "Per minggu dari earnedValue(p,w) di integration.ts: BAC/RAP = Σ totalDirect aktivitas daun, PV rencana, EV = Σ totalDirect×prog terpadu/100, AC = Σ actualCostAt daun (legacy p.act + actualEntries ≤ minggu); fisik % = pctcell(EV,BAC) dan keuangan % = pctcell(AC,BAC).",
        ...legacyTrace(ctx),
      ],
    });
};

// ---------- 38 Deviasi progres ----------
const b38: ReportBuilder = (ctx) => {
  const leaves = leavesAt(ctx, Wof(ctx));
  if (!leaves.length) {
    return doc(ctx, "38", "Deviasi progres", "Pengendalian",
      "Selisih rencana dan aktual per aktivitas daun pada minggu laporan beserta ringkasan SPI.",
      [heldSection("Deviasi Progres — Ditahan", noLeavesMsg)],
      { blockers: [noLeavesMsg], signRole: signOf(ctx), traces: ["activities(p,minggu laporan) tidak menghasilkan aktivitas daun terjadwal."] });
  }
  const rows = leaves.map((a) => [
    a.row.no,
    actLabel(ctx, a.id),
    a.row.total,
    a.plan,
    a.prog,
    a.prog - a.plan,
    a.progSource,
    a.progWeek ?? "—",
  ]);
  const ev = earnedValue(ctx.p, Wof(ctx));
  const deviasi: Section = {
    title: `Deviasi per aktivitas daun pada minggu laporan (${Wof(ctx)})`,
    note: leaves.every((a) => a.prog === 0)
      ? "Tidak ada progres aktual (>0) pada minggu laporan; aktual 0% ditampilkan apa adanya dari resolver progres terpadu (bukan diisi rencana)."
      : undefined,
    columns: [
      { label: "WBS", kind: "text", width: 60 },
      { label: "Aktivitas", kind: "text", width: 220 },
      { label: "Nilai aktivitas (Rp)", kind: "money", width: 140 },
      { label: "Rencana (%)", kind: "pct", width: 100 },
      { label: "Aktual (%)", kind: "pct", width: 100 },
      { label: "Selisih (poin)", kind: "num", width: 110 },
      { label: "Sumber progres", kind: "text", width: 120 },
      { label: "Minggu opname", kind: "num", width: 110 },
    ],
    rows,
  };
  const summary: Section = {
    title: "Ringkasan kinerja pada minggu laporan",
    columns: [
      { label: "Indikator", kind: "text", width: 180 },
      { label: "PV (Rp)", kind: "money", width: 140 },
      { label: "EV (Rp)", kind: "money", width: 140 },
      { label: "AC (Rp)", kind: "money", width: 140 },
      { label: "SPI", kind: "num", width: 90 },
      { label: "CPI", kind: "num", width: 90 },
    ],
    rows: [[
      `Minggu ${Wof(ctx)}`,
      ev.pv,
      ev.ev,
      ev.ac,
      ev.pv > 0 ? dcell(ev.spi, 2, 1) : dcell(null, 2, 1),
      ev.ac > 0 ? dcell(ev.cpi, 2, 3) : dcell(null, 2, 3),
    ]],
  };
  return doc(ctx, "38", "Deviasi progres", "Pengendalian",
    "Selisih rencana dan aktual per aktivitas daun pada minggu laporan beserta ringkasan SPI.",
    [deviasi, summary],
    {
      signRole: signOf(ctx),
      traces: [
        "Rencana % dari Act.plan activities() di compute.ts (clamp linier (minggu−start)/durasi×100 per daun terjadwal); aktual % dari prog terpadu effectiveProgressMap; selisih adalah poin persen aktual−rencana, bukan persen baru.",
        `Ringkasan dari earnedValue(p,minggu laporan): PV Rp${ev.pv}, EV Rp${ev.ev}, AC Rp${ev.ac}; SPI = dcell(EV,PV), CPI = dcell(EV,AC)${ev.pv > 0 ? "" : " (PV nol sehingga SPI tidak terdefinisi dan ditulis —)"}${ev.ac > 0 ? "" : " (AC nol sehingga CPI tidak terdefinisi dan ditulis —)"}.`,
        ...legacyTrace(ctx),
      ],
    });
};

// ---------- 39 Tambah kurang CCO VO ----------
const b39: ReportBuilder = (ctx) => {
  const msg =
    "Tambah kurang CCO/VO ditahan — model data proyek saat ini tidak memiliki medan CCO/VO (CommercialState hanya memuat opname, terms, payments, actualEntries, retentionPct, downPaymentPct), sehingga tidak ada nilai tambah/kurang yang dapat dilaporkan dan tidak ada angka yang dikarang. Petunjuk: tambahkan medan CCO/VO di data proyek (di luar model saat ini) sebelum laporan ini dapat diterbitkan.";
  return doc(ctx, "39", "Tambah kurang CCO VO", "Pengendalian",
    "Rekap tambah-kurang CCO/VO yang ditahan karena model belum memiliki medan CCO/VO.",
    [heldSection("Tambah Kurang (CCO/VO) — Ditahan", msg)],
    {
      blockers: [msg],
      signRole: signOf(ctx),
      traces: ["Pemeriksaan types.ts Project/CommercialState: tidak ditemukan medan CCO, VO, atau change-order apa pun; termin/opname tidak dipakai sebagai pengganti CCO karena keduanya adalah penagihan progres, bukan perubahan kontrak."],
    });
};

// ---------- 40 Kontrak awal vs addendum ----------
const b40: ReportBuilder = (ctx) => {
  const msg =
    "Addendum belum ada di model data proyek — nilai kontrak berjalan (kontrak awal + addendum) ditahan sampai addendum tercatat; nilai kontrak awal yang ditampilkan bukan nilai kontrak berjalan.";
  const section: Section = {
    title: "Kontrak awal vs addendum",
    columns: [
      { label: "Komponen", kind: "text", width: 220 },
      { label: "Nilai (Rp)", kind: "money", width: 160 },
      { label: "Dasar / keterangan", kind: "text", width: 360 },
    ],
    rows: [
      ["Kontrak awal", ctx.sum.a, "summarize().a (= compute().total seluruh proyek) — dasar penagihan termin pada laporan kelompok ini"],
      ["Addendum", "belum ada", "Tidak ada medan addendum di Project/CommercialState; kolom dibiarkan berlabel belum ada, bukan Rp0"],
      ["Kontrak awal + addendum", "belum ada", "Tidak dapat dijumlahkan sebelum addendum tercatat; tidak disamakan dengan CCO/VO karangan maupun kumulatif termin"],
    ],
  };
  return doc(ctx, "40", "Kontrak awal vs addendum", "Pengendalian",
    "Perbandingan nilai kontrak awal dengan addendum yang belum tercatat di model.",
    [section],
    {
      blockers: [msg],
      signRole: signOf(ctx),
      traces: [
        `Kontrak awal = sum.a dari summarize() di compute.ts (Rp${ctx.sum.a}).`,
        "Kumulatif gross termin adalah penagihan progres terhadap kontrak awal, bukan addendum; karena itu tidak dipakai sebagai nilai addendum pada laporan ini.",
      ],
    });
};

// ---------- 41 Monthly Certificate ----------
const b41: ReportBuilder = (ctx) => {
  const terms = termsOf(ctx);
  if (!terms.length) {
    const msg =
      "Belum ada termin di commercial.terms — terbitkan termin dari opname di Pengendalian Biaya (tab Opname & termin) untuk membentuk Monthly Certificate.";
    return doc(ctx, "41", "Monthly Certificate", "Pengendalian",
      "Agregat termin per bulan sebagai Monthly Certificate.",
      [heldSection("Monthly Certificate — Ditahan", msg)],
      { blockers: [msg], signRole: signOf(ctx), traces: ["commercial.terms kosong/tidak ada; tidak ada bulan yang dapat diagregatkan."] });
  }
  const buckets = new Map<number, { gross: number; ret: number; dp: number; net: number; count: number; min: number; max: number }>();
  for (const t of terms) {
    const w = amt(t.week);
    const m = Math.floor(w / 4) + 1;
    const b = buckets.get(m) ?? { gross: 0, ret: 0, dp: 0, net: 0, count: 0, min: w, max: w };
    b.gross += amt(t.gross); b.ret += amt(t.retention); b.dp += amt(t.downPayment); b.net += amt(t.net);
    b.count += 1; b.min = Math.min(b.min, w); b.max = Math.max(b.max, w);
    buckets.set(m, b);
  }
  let cum = 0;
  const rows: Section["rows"] = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([m, b]) => {
      cum += b.gross;
      return [`Bulan ${m}`, `minggu ${b.min}–${b.max}`, b.count, b.gross, b.ret, b.dp, b.net, cum];
    });
  const tot = (k: "gross" | "ret" | "dp" | "net") => sumOf([...buckets.values()].map((b) => b[k]));
  const section: Section = {
    title: "Monthly Certificate per bulan (minggu 0–3 = Bulan 1, 4–7 = Bulan 2, dst.)",
    columns: [
      { label: "Bulan", kind: "text", width: 90 },
      { label: "Rentang minggu termin", kind: "text", width: 150 },
      { label: "Termin (termin)", kind: "num", width: 90 },
      { label: "Gross (Rp)", kind: "money", width: 140 },
      { label: "Retensi (Rp)", kind: "money", width: 130 },
      { label: "Uang muka (Rp)", kind: "money", width: 130 },
      { label: "Neto (Rp)", kind: "money", width: 140 },
      { label: "Kumulatif gross (Rp)", kind: "money", width: 160 },
    ],
    rows,
    foot: [["Jumlah", null, null, scl(tot("gross"), 3), scl(tot("ret"), 4), scl(tot("dp"), 5), scl(tot("net"), 6), null]],
  };
  return doc(ctx, "41", "Monthly Certificate", "Pengendalian",
    "Agregat termin per bulan sebagai Monthly Certificate.",
    [section],
    {
      signRole: signOf(ctx),
      traces: [
        "Pengelompokan commercial.terms oleh floor(week/4)+1 (identik dengan pengelompokan bulan pada laporan 34); hanya bulan yang memiliki termin yang ditampilkan.",
        "Gross, retensi, uang muka, dan neto adalah jumlah field tersimpan TermEntry per bulan apa adanya (tidak dihitung ulang dengan makeTerm); footer memakai scl per kolom uang.",
      ],
    });
};

// ---------- 42 Rincian termin ----------
const b42: ReportBuilder = (ctx) => {
  const terms = termsOf(ctx);
  if (!terms.length) {
    const msg =
      "Belum ada termin di commercial.terms — terbitkan termin dari opname di Pengendalian Biaya (tab Opname & termin).";
    return doc(ctx, "42", "Rincian termin", "Pengendalian",
      "Rincian setiap termin tersimpan beserta kumulatif gross-nya.",
      [heldSection("Rincian Termin — Ditahan", msg)],
      { blockers: [msg], signRole: signOf(ctx), traces: ["commercial.terms kosong/tidak ada; tidak ada termin yang dapat dirinci."] });
  }
  let cum = 0;
  const rows = terms.map((t, i) => {
    cum += amt(t.gross);
    return [i + 1, t.name ?? "", t.id ?? "", amt(t.week), amt(t.gross), amt(t.retention), amt(t.downPayment), amt(t.previous), amt(t.net), cum];
  });
  const section: Section = {
    title: "Rincian termin tersimpan",
    columns: [
      { label: "No", kind: "num", width: 50 },
      { label: "Termin", kind: "text", width: 160 },
      { label: "ID termin", kind: "text", width: 120 },
      { label: "Minggu", kind: "num", width: 80 },
      { label: "Gross (Rp)", kind: "money", width: 140 },
      { label: "Retensi (Rp)", kind: "money", width: 130 },
      { label: "Uang muka (Rp)", kind: "money", width: 130 },
      { label: "Previous tersimpan (Rp)", kind: "money", width: 160 },
      { label: "Neto (Rp)", kind: "money", width: 140 },
      { label: "Kumulatif gross (Rp)", kind: "money", width: 160 },
    ],
    rows,
    foot: [[
      "Jumlah", null, null, null,
      scl(sumOf(terms.map((t) => amt(t.gross))), 4),
      scl(sumOf(terms.map((t) => amt(t.retention))), 5),
      scl(sumOf(terms.map((t) => amt(t.downPayment))), 6),
      null,
      scl(sumOf(terms.map((t) => amt(t.net))), 8),
      cum,
    ]],
  };
  return doc(ctx, "42", "Rincian termin", "Pengendalian",
    "Rincian setiap termin tersimpan beserta kumulatif gross-nya.",
    [section],
    {
      signRole: signOf(ctx),
      traces: [
        "commercial.terms ditampilkan apa adanya dalam urutan tersimpan (nama, minggu, gross, retention, downPayment, previous, net tidak dihitung ulang); kumulatif gross adalah jumlah berjalan gross dalam urutan tampilan.",
        "Previous tersimpan tidak dijumlahkan pada footer karena ia adalah kumulatif sebelum termin masing-masing (menjumlahkannya menghitung ganda); pola asal-usulnya makeTerm di integration.ts.",
      ],
    });
};

// ---------- 43 Rekap pembayaran retensi uang muka ----------
const b43: ReportBuilder = (ctx) => {
  const terms = termsOf(ctx);
  const payments = paymentsOf(ctx);
  const hasTerms = terms.length > 0;
  const hasPayments = payments.length > 0;
  const blockers: string[] = [];
  const traces: string[] = [];
  const sections: Section[] = [];
  const termIds = new Set(terms.map((t) => t.id));
  const paidOf = (termId: string | undefined): number =>
    sumOf(payments.filter((x) => x.termId === termId).map((x) => amt(x.amount)));
  if (!hasTerms) {
    const msg = "Belum ada termin di commercial.terms — retensi dan uang muka tidak dapat direkap sebelum termin diterbitkan di Pengendalian Biaya.";
    blockers.push(msg);
    sections.push(heldSection("Rekap Retensi & Uang Muka — Ditahan", msg));
    if (hasPayments) traces.push(`Ada ${payments.length} pembayaran tercatat tetapi tidak ada termin yang cocok (termId tak tertaut); pembayaran itu tidak dialokasikan ke termin mana pun.`);
  } else if (hasPayments) {
    const rows = terms.map((t) => {
      const paid = paidOf(t.id);
      return [t.name ?? "", t.id ?? "", amt(t.week), amt(t.gross), amt(t.retention), amt(t.downPayment), amt(t.net), paid, amt(t.net) - paid];
    });
    sections.push({
      title: "Rekap retensi, uang muka, dan pembayaran per termin",
      columns: [
        { label: "Termin", kind: "text", width: 160 },
        { label: "ID termin", kind: "text", width: 120 },
        { label: "Minggu", kind: "num", width: 80 },
        { label: "Gross (Rp)", kind: "money", width: 140 },
        { label: "Retensi (Rp)", kind: "money", width: 130 },
        { label: "Uang muka (Rp)", kind: "money", width: 130 },
        { label: "Neto termin (Rp)", kind: "money", width: 140 },
        { label: "Terbayar (Rp)", kind: "money", width: 140 },
        { label: "Sisa belum dibayar (Rp)", kind: "money", width: 170 },
      ],
      rows,
      foot: [[
        "Jumlah", null, null,
        scl(sumOf(terms.map((t) => amt(t.gross))), 3),
        scl(sumOf(terms.map((t) => amt(t.retention))), 4),
        scl(sumOf(terms.map((t) => amt(t.downPayment))), 5),
        scl(sumOf(terms.map((t) => amt(t.net))), 6),
        scl(sumOf(terms.map((t) => paidOf(t.id))), 7),
        scl(sumOf(terms.map((t) => amt(t.net) - paidOf(t.id))), 8),
      ]],
    });
    traces.push("Terbayar per termin = Σ commercial.payments dengan termId yang sama; sisa belum dibayar = neto termin − terbayar per termin (ditampilkan apa adanya, termasuk negatif bila terbayar melebihi neto).");
    const orphan = payments.filter((x) => !termIds.has(x.termId));
    if (orphan.length) traces.push(`${orphan.length} pembayaran dengan termId tak dikenal tidak ikut kolom terbayar: ${orphan.map((x) => x.id).join(", ")}.`);
  } else {
    const rows = terms.map((t) => [t.name ?? "", t.id ?? "", amt(t.week), amt(t.gross), amt(t.retention), amt(t.downPayment), amt(t.net)]);
    sections.push({
      title: "Rekap retensi dan uang muka per termin (pembayaran belum tercatat)",
      columns: [
        { label: "Termin", kind: "text", width: 160 },
        { label: "ID termin", kind: "text", width: 120 },
        { label: "Minggu", kind: "num", width: 80 },
        { label: "Gross (Rp)", kind: "money", width: 140 },
        { label: "Retensi (Rp)", kind: "money", width: 130 },
        { label: "Uang muka (Rp)", kind: "money", width: 130 },
        { label: "Neto termin (Rp)", kind: "money", width: 140 },
      ],
      rows,
      foot: [[
        "Jumlah", null, null,
        scl(sumOf(terms.map((t) => amt(t.gross))), 3),
        scl(sumOf(terms.map((t) => amt(t.retention))), 4),
        scl(sumOf(terms.map((t) => amt(t.downPayment))), 5),
        scl(sumOf(terms.map((t) => amt(t.net))), 6),
      ]],
    });
    const msg =
      "Pembayaran belum tercatat di commercial.payments — sisa belum dibayar per termin ditahan dan tidak diasumsikan Rp0; retensi dan uang muka tetap direkap dari terms.";
    blockers.push(msg);
    sections.push(heldSection("Pembayaran per Termin — Ditahan", msg));
  }
  traces.push("Σ retensi dan Σ uang muka adalah jumlah field tersimpan TermEntry.retention/downPayment (footer scl), tidak dihitung ulang dari retentionPct/downPaymentPct commercial — pola asal-usul termin adalah makeTerm di integration.ts.");
  return doc(ctx, "43", "Rekap pembayaran retensi uang muka", "Pengendalian",
    "Rekap retensi, uang muka, pembayaran per termin, dan sisa belum dibayar.",
    sections,
    { blockers, signRole: signOf(ctx), traces });
};

export const G5: Record<string, ReportBuilder> = {
  "34": b34,
  "35": b35,
  "36": b36,
  "37": b37,
  "38": b38,
  "39": b39,
  "40": b40,
  "41": b41,
  "42": b42,
  "43": b43,
};
