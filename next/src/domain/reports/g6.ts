// G6 Dokumen60 (ID 44–50): CPM, Resource Histogram, Biaya rencana aktual, EVM,
// Proyeksi biaya akhir, Cash flow aktual, Final Account.
// Satu sumber: fungsi domain integration.ts/compute.ts apa adanya — tanpa total paralel.
import { activities } from "../compute";
import { cashFlow, criticalPath, earnedValue, fmtDate, resourceHistogram, weekDate } from "../integration";
import {
  dcell,
  doc,
  heldSection,
  num,
  pctcell,
  pctOf,
  safeDiv,
  scl,
  sumOf,
  type ReportBuilder,
  type ReportCtx,
  type Section,
} from "./contract";

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const dateOf = (ctx: ReportCtx, week: number, end = false): string => fmtDate(weekDate(ctx.p, week, end));
const leavesAt = (ctx: ReportCtx, week?: number) => activities(ctx.p, week).filter((a) => !a.summary);
const money = (label: string) => ({ label, kind: "money" as const });

// ---------- 44 CPM ----------
const report44: ReportBuilder = (ctx) => {
  const { p, c } = ctx;
  const cpm = criticalPath(p);
  const leaves = leavesAt(ctx);
  const traces = [
    `CPM: criticalPath(p) atas ${leaves.length} aktivitas daun terjadwal; tanggal dari kalender p.schedule.calendar via weekDate/fmtDate.`,
    `Durasi proyek CPM = finish criticalPath (${r3(cpm.finish)} minggu); durasi rencana p.info.durasi = ${p.info.durasi} minggu.`,
  ];
  const blockers = cpm.errors.map(
    (e) => `CPM ditahan: ${e} Perbaiki dependensi siklus pada jadwal; aktivitas siklus mempertahankan tanggal manual.`,
  );
  if (!leaves.length) {
    return doc(ctx, "44", "CPM", "Pengendalian", "Jadwal CPM per aktivitas daun: ES/EF/LS/LF, float, jalur kritis, dan durasi proyek.",
      [heldSection("CPM ditahan", "Belum ada aktivitas terjadwal daun — buat jadwal dari WBS dan isi p.sched lebih dulu.")],
      { blockers: [...blockers, "Belum ada aktivitas terjadwal daun (p.sched kosong pada baris group) — buat jadwal lebih dulu."], traces });
  }
  const deps = p.schedule?.dependencies ?? [];
  if (!deps.length) traces.push("Tanpa dependensi: ES/EF dari tanggal manual p.sched; criticalPath menandai tidak ada aktivitas kritis (critical hanya bila ada dependensi).");
  const rows = leaves.map((a) => {
    const n = cpm.nodes.get(a.id);
    const es = r3(n?.es ?? a.start), ef = r3(n?.ef ?? a.end), ls = r3(n?.ls ?? a.start), lf = r3(n?.lf ?? a.end);
    return [
      a.row.name,
      a.row.no,
      r3(a.end - a.start),
      es, ef, ls, lf,
      r3(n?.float ?? 0),
      n?.critical ? "Kritis" : "—",
      dateOf(ctx, es),
      dateOf(ctx, ef, true),
    ];
  });
  const criticalSorted = [...cpm.nodes.values()].filter((n) => n.critical)
    .sort((x, y) => x.es - y.es || String(c.byId.get(x.id)?.no ?? "").localeCompare(String(c.byId.get(y.id)?.no ?? "")));
  const criticalPathText = criticalSorted.length
    ? criticalSorted.map((n) => `${c.byId.get(n.id)?.no ?? ""} ${c.byId.get(n.id)?.name ?? n.id}`).join(" → ")
    : "— (tidak ada jalur kritis; CPM menandai kritis hanya bila ada dependensi)";
  const sections: Section[] = [
    {
      title: "CPM per aktivitas daun",
      note: "ES/EF hitung maju minggu proyek; LS/LF hitung mundur dari finish CPM. Float = LS − ES.",
      columns: [
        { label: "Aktivitas", kind: "text" }, { label: "WBS", kind: "text" },
        { label: "Durasi (mg)", unit: "minggu", kind: "num" },
        { label: "ES (mg)", unit: "minggu", kind: "num" }, { label: "EF (mg)", unit: "minggu", kind: "num" },
        { label: "LS (mg)", unit: "minggu", kind: "num" }, { label: "LF (mg)", unit: "minggu", kind: "num" },
        { label: "Float (mg)", unit: "minggu", kind: "num" }, { label: "Status", kind: "text" },
        { label: "Mulai (ES)", kind: "date" }, { label: "Selesai (EF)", kind: "date" },
      ],
      rows,
    },
    {
      title: "Ringkasan CPM",
      columns: [{ label: "Uraian", kind: "text" }, { label: "Nilai", kind: "text" }],
      rows: [
        ["Durasi proyek CPM (minggu selesai)", r3(cpm.finish)],
        ["Durasi rencana proyek p.info.durasi (minggu)", p.info.durasi],
        ["Aktivitas daun terjadwal", leaves.length],
        ["Aktivitas kritis", criticalSorted.length],
        ["Jalur kritis (urut ES)", criticalPathText],
        ["Dependensi terjadwal", deps.length],
      ],
    },
  ];
  return doc(ctx, "44", "CPM", "Pengendalian", "Jadwal CPM per aktivitas daun: ES/EF/LS/LF, float, jalur kritis, dan durasi proyek.",
    sections, { blockers, traces });
};

// ---------- 45 Resource Histogram ----------
const report45: ReportBuilder = (ctx) => {
  const hist = resourceHistogram(ctx.p);
  const leaves = leavesAt(ctx);
  const traces = [
    "Resource Histogram: resourceHistogram(p) — laborOH per aktivitas dari activityResources (komponen upah AHSP × volume, dibagi prorata overlap minggu), crew = laborOH / hari kerja kalender.",
    "plannedCost = increment biaya langsung rencana (row.totalDirect) minggu ini; plannedValue = increment nilai rencana (row.total) minggu ini — bukan kumulatif; pengakumulasian hanya di ID 46.",
  ];
  if (!leaves.length) {
    return doc(ctx, "45", "Resource Histogram", "Pengendalian", "Kebutuhan tenaga (OH/regu) dan biaya rencana per minggu dari histogram sumber daya.",
      [heldSection("Resource Histogram ditahan", "Belum ada aktivitas terjadwal daun — buat jadwal dari WBS lebih dulu; histogram kosong tidak ditampilkan sebagai laporan.")],
      { blockers: ["Belum ada aktivitas terjadwal daun (p.sched kosong pada baris group) — buat jadwal lebih dulu."], traces });
  }
  const sections: Section[] = [{
    title: "Histogram sumber daya per minggu",
    note: "plannedValue pada baris ini adalah nilai minggu ini (increment).",
    columns: [
      { label: "Minggu ke-", kind: "num" }, { label: "Tanggal mulai", kind: "date" },
      { label: "Labor (OH)", unit: "OH", kind: "num" }, { label: "Regu rata-rata", unit: "orang", kind: "num" },
      money("Biaya langsung rencana (Rp/minggu)"), money("Nilai rencana plannedValue (Rp/minggu ini)"),
    ],
    rows: hist.map((w) => [w.week + 1, dateOf(ctx, w.week), w.laborOH, w.crew, w.plannedCost, w.plannedValue]),
    foot: [[
      "TOTAL", "",
      scl(sumOf(hist.map((w) => w.laborOH)), 2),
      "—",
      scl(sumOf(hist.map((w) => w.plannedCost)), 4),
      scl(sumOf(hist.map((w) => w.plannedValue)), 5),
    ]],
  }];
  return doc(ctx, "45", "Resource Histogram", "Pengendalian", "Kebutuhan tenaga (OH/regu) dan biaya rencana per minggu dari histogram sumber daya.",
    sections, { traces });
};

// ---------- 46 Biaya rencana aktual ----------
const report46: ReportBuilder = (ctx) => {
  const { p } = ctx;
  const hist = resourceHistogram(p);
  const leaves = leavesAt(ctx);
  const entries = (p.commercial?.actualEntries ?? []).filter(
    (x) => x && isFinite(x.week) && isFinite(x.amount),
  );
  const hasEntries = entries.length > 0;
  const horizon = Math.max(hist.length, ...entries.map((x) => Math.floor(x.week) + 1), 1);
  // AC kumulatif dari SATU sumber terpilih saja (prompt: jangan campur).
  let acCumSeries: number[];
  if (hasEntries) {
    let run = 0;
    acCumSeries = Array.from({ length: horizon }, (_, w) => {
      run += sumOf(entries.filter((x) => Math.floor(x.week) === w).map((x) => x.amount));
      return run;
    });
  } else {
    acCumSeries = Array.from({ length: horizon }, (_, w) =>
      sumOf(leavesAt(ctx, w).map((a) => a.actual)));
  }
  const acTotal = acCumSeries.length ? acCumSeries[acCumSeries.length - 1] : 0;
  const traces = [
    "PV kumulatif: increment plannedValue resourceHistogram(p) per minggu diakumulasikan di builder (plannedValue mingguan adalah increment berbasis row.total).",
    hasEntries
      ? `AC kumulatif HANYA dari p.commercial.actualEntries (${entries.length} entri valid bertanggal); activities.actual TIDAK dicampur ke angka ini.`
      : "actualEntries kosong: AC kumulatif dari activities(p,minggu).actual per minggu (p.act legacy via actualCostAt, tak bertanggal sehingga tampil sejak minggu pertama) — bukan actualEntries; kedua sumber TIDAK dicampur dalam satu angka.",
  ];
  if (!leaves.length) {
    return doc(ctx, "46", "Biaya rencana aktual", "Pengendalian", "Perbandingan mingguan PV kumulatif rencana terhadap AC kumulatif aktual dari satu sumber biaya tercatat.",
      [heldSection("Biaya rencana aktual ditahan", "Belum ada aktivitas terjadwal daun — buat jadwal dari WBS lebih dulu.")],
      { blockers: ["Belum ada aktivitas terjadwal daun (p.sched kosong pada baris group) — buat jadwal lebih dulu."], traces });
  }
  const blockers: string[] = [];
  if (acTotal === 0) blockers.push("Belum ada biaya aktual tercatat pada minggu-minggu ini (actualEntries kosong dan activities.actual = 0) — catat biaya aktual sebelum memakai perbandingan ini sebagai final.");
  let pvRun = 0;
  const rows = Array.from({ length: horizon }, (_, w) => {
    const pvInc = hist[w]?.plannedValue ?? 0;
    pvRun += pvInc;
    const acCum = acCumSeries[w] ?? 0;
    const acInc = acCum - (acCumSeries[w - 1] ?? 0);
    return [
      w + 1, dateOf(ctx, w), pvInc, pvRun, acInc, acCum,
      pctcell(pctOf(acCum, pvRun), 5, 3),
      pvRun - acCum,
    ];
  });
  const pvTotal = rows.length ? (rows[rows.length - 1][3] as number) : 0;
  const sections: Section[] = [{
    title: "PV kumulatif rencana vs AC kumulatif aktual per minggu",
    note: hasEntries ? "Sumber AC: actualEntries saja." : "Sumber AC: activities.actual (actualEntries kosong).",
    columns: [
      { label: "Minggu ke-", kind: "num" }, { label: "Tanggal mulai", kind: "date" },
      money("PV minggu ini (Rp)"), money("PV kumulatif (Rp)"),
      money("AC minggu ini (Rp)"), money("AC kumulatif (Rp)"),
      { label: "AC thd PV kumulatif", unit: "%", kind: "pct" },
      money("Selisih PV−AC kumulatif (Rp)"),
    ],
    rows,
    foot: [[
      "TOTAL", "",
      scl(sumOf(hist.map((w) => w.plannedValue)), 2), pvTotal,
      scl(sumOf(rows.map((r) => r[4] as number)), 4), acTotal,
      "—", pvTotal - acTotal,
    ]],
  }];
  return doc(ctx, "46", "Biaya rencana aktual", "Pengendalian", "Perbandingan mingguan PV kumulatif rencana terhadap AC kumulatif aktual dari satu sumber biaya tercatat.",
    sections, { blockers, traces });
};

// ---------- 47 EVM ----------
const report47: ReportBuilder = (ctx) => {
  const ev = earnedValue(ctx.p, ctx.week);
  const leaves = leavesAt(ctx, ctx.week);
  const traces = [
    `EVM: earnedValue(p, minggu laporan ${ctx.week}) — BAC/RAP dari Σ totalDirect aktivitas daun terjadwal (${leaves.length} daun); PV kumulatif linear, EV dari progres terpadu minggu laporan, AC dari actualCostAt aktivitas daun.`,
    "Pembanding laporan lama: CommercialDoc EVM (control.tsx) menampilkan indikator yang sama; laporan evm lama (laporan.tsx) hanya subset tanpa CV/SV/VAC/TCPI/%selesai/%terpakai. Laporan ini menampilkan seluruhnya dari earnedValue yang sama.",
    "Bila AC = 0 earnedValue lama mengembalikan CPI fallback 1; laporan ini menampilkan CPI/TCPI “—” dan menahan final, bukan memakai 1 sebagai efisiensi terukur.",
  ];
  if (!leaves.length) {
    return doc(ctx, "47", "EVM", "Pengendalian", "Indikator earned value pada minggu laporan: BAC, PV, EV, AC, CPI/SPI, varian, dan proyeksi awal EAC/ETC/VAC/TCPI.",
      [heldSection("EVM ditahan", "Belum ada aktivitas terjadwal daun — buat jadwal dari WBS lebih dulu.")],
      { blockers: ["Belum ada aktivitas terjadwal daun (p.sched kosong pada baris group) — EVM tidak dapat dihitung."], traces });
  }
  const blockers: string[] = [];
  if (ev.ac === 0) blockers.push("AC = 0 pada minggu laporan — CPI dan TCPI tidak terukur; catat biaya aktual (actualEntries/p.act) lebih dulu sebelum final.");
  if (ev.bac === 0) blockers.push("BAC/RAP = 0 — tidak ada nilai rencana aktivitas terjadwal; periksa jadwal dan harga pekerjaan.");
  const cpiV = safeDiv(ev.ev, ev.ac);
  const spiV = safeDiv(ev.ev, ev.pv);
  const tcpiCell: number | string = ev.bac - ev.ac !== 0 ? ev.tcpi : "—";
  const detail: [string, number | string, string][] = [
    ["BAC (RAP)", ev.bac, "Rp — Σ totalDirect daun terjadwal (earnedValue.bac)"],
    ["PV (planned value)", ev.pv, "Rp — kumulatif rencana linear s.d. minggu laporan"],
    ["EV (earned value)", ev.ev, "Rp — Σ totalDirect × progres terpadu"],
    ["AC (actual cost)", ev.ac, "Rp — Σ actualCostAt daun pada minggu laporan"],
    ["CPI", cpiV ?? "—", "EV / AC"],
    ["SPI", spiV ?? "—", "EV / PV"],
    ["CV", ev.cv, "Rp — EV − AC"],
    ["SV", ev.sv, "Rp — EV − PV"],
    ["EAC", ev.eac, "Rp — BAC / CPI (earnedValue; fallback BAC bila CPI tak terdefinisi di fungsi domain)"],
    ["ETC", ev.etc, "Rp — EAC − AC (tak negatif, earnedValue)"],
    ["VAC", ev.vac, "Rp — BAC − EAC"],
    ["TCPI", tcpiCell, "(BAC − EV) / (BAC − AC)"],
    ["% selesai", ev.pctComplete, "% — EV / BAC"],
    ["% terpakai", ev.pctSpent, "% — AC / BAC"],
    ["Forecast durasi", ev.forecastWeeks, "minggu — durasi rencana / SPI bila SPI > 0 (earnedValue)"],
    ["Minggu laporan", ctx.week, "minggu — ctx.week (reportWeekOf)"],
  ];
  const sections: Section[] = [
    {
      title: `Indikator EVM (minggu laporan ${ctx.week})`,
      columns: [
        money("BAC (Rp)"), money("PV (Rp)"), money("EV (Rp)"), money("AC (Rp)"),
        { label: "CPI", kind: "num" }, { label: "SPI", kind: "num" },
        money("CV (Rp)"), money("SV (Rp)"), money("EAC (Rp)"), money("ETC (Rp)"), money("VAC (Rp)"),
        { label: "TCPI", kind: "num" },
        { label: "% selesai", unit: "%", kind: "pct" }, { label: "% terpakai", unit: "%", kind: "pct" },
        { label: "Forecast durasi (mg)", unit: "minggu", kind: "num" },
      ],
      rows: [[
        ev.bac, ev.pv, ev.ev, ev.ac,
        dcell(cpiV, 2, 3), dcell(spiV, 2, 1),
        ev.cv, ev.sv, ev.eac, ev.etc, ev.vac, tcpiCell,
        pctcell(pctOf(ev.ev, ev.bac), 2, 0), pctcell(pctOf(ev.ac, ev.bac), 3, 0),
        ev.forecastWeeks,
      ]],
    },
    {
      title: "Uraian indikator EVM",
      columns: [{ label: "Indikator", kind: "text" }, { label: "Nilai", kind: "num" }, { label: "Rumus / sumber", kind: "text" }],
      rows: detail.map(([a, b, c]) => [a, b, c]),
    },
  ];
  return doc(ctx, "47", "EVM", "Pengendalian", "Indikator earned value pada minggu laporan: BAC, PV, EV, AC, CPI/SPI, varian, dan proyeksi awal EAC/ETC/VAC/TCPI.",
    sections, { blockers, traces });
};

// ---------- 48 Proyeksi biaya akhir ----------
const report48: ReportBuilder = (ctx) => {
  const ev = earnedValue(ctx.p, ctx.week);
  const leaves = leavesAt(ctx, ctx.week);
  const cpiV = safeDiv(ev.ev, ev.ac);
  const eac1 = cpiV !== null && cpiV > 0 ? ev.bac / cpiV : null; // BAC/CPI
  const eac2 = ev.ac + (ev.bac - ev.ev); // AC+(BAC-EV)
  const etc1 = eac1 !== null ? Math.max(0, eac1 - ev.ac) : null;
  const vac1 = eac1 !== null ? ev.bac - eac1 : null;
  const etc2 = eac2 - ev.ac;
  const vac2 = ev.bac - eac2;
  const tcpiV = ev.bac - ev.ac !== 0 ? (ev.bac - ev.ev) / (ev.bac - ev.ac) : null;
  const traces = [
    `Proyeksi biaya akhir dari EVM minggu laporan ${ctx.week} (earnedValue(p, ctx.week)); EAC varian 1 = BAC/CPI, varian 2 = AC+(BAC−EV), keduanya tampil berlabel rumus.`,
    "ETC/VAC utama mengikuti EAC varian BAC/CPI; pasangan ETC/VAC varian AC+(BAC−EV) juga ditampilkan agar pembaca tidak mencampur rumus.",
  ];
  if (!leaves.length) {
    return doc(ctx, "48", "Proyeksi biaya akhir", "Pengendalian", "Proyeksi biaya akhir proyek dari EVM dengan dua varian rumus EAC berlabel.",
      [heldSection("Proyeksi biaya akhir ditahan", "Belum ada aktivitas terjadwal daun — buat jadwal dari WBS lebih dulu.")],
      { blockers: ["Belum ada aktivitas terjadwal daun (p.sched kosong pada baris group) — proyeksi tidak dapat dihitung."], traces });
  }
  const blockers: string[] = [];
  if (ev.ac === 0) blockers.push("AC = 0 — belum ada biaya aktual; proyeksi aktual ditahan, catat biaya aktual (actualEntries/p.act) lebih dulu.");
  if (ev.bac === 0) blockers.push("BAC/RAP = 0 — tidak ada nilai rencana aktivitas terjadwal; proyeksi tidak dapat dihitung.");
  if (cpiV === 0) blockers.push("CPI = 0 (EV = 0) — EAC rumus BAC/CPI tidak terdefinisi; hanya EAC AC+(BAC−EV) yang aritmetis tampil, final tetap ditahan.");
  const dash = (v: number | null) => (v === null ? "—" : v);
  const sections: Section[] = [
    {
      title: `Proyeksi biaya akhir (minggu laporan ${ctx.week})`,
      columns: [
        money("BAC (Rp)"), money("EV (Rp)"), money("AC (Rp)"), { label: "CPI", kind: "num" },
        money("EAC — BAC/CPI (Rp)"), money("EAC — AC+(BAC−EV) (Rp)"),
        money("ETC — BAC/CPI (Rp)"), money("VAC — BAC/CPI (Rp)"), { label: "TCPI", kind: "num" },
      ],
      rows: [[
        ev.bac, ev.ev, ev.ac, dcell(cpiV, 1, 2),
        dcell(eac1, 0, 3), eac2,
        dash(etc1), dash(vac1), dash(tcpiV),
      ]],
    },
    {
      title: "Uraian varian proyeksi",
      columns: [{ label: "Komponen", kind: "text" }, { label: "Nilai", kind: "num" }, { label: "Rumus", kind: "text" }],
      rows: [
        ["EAC — varian BAC/CPI", dash(eac1), "BAC / CPI"],
        ["ETC — varian BAC/CPI", dash(etc1), "EAC(BAC/CPI) − AC (tak negatif)"],
        ["VAC — varian BAC/CPI", dash(vac1), "BAC − EAC(BAC/CPI)"],
        ["EAC — varian AC+(BAC−EV)", eac2, "AC + (BAC − EV)"],
        ["ETC — varian AC+(BAC−EV)", etc2, "EAC(AC+(BAC−EV)) − AC = BAC − EV"],
        ["VAC — varian AC+(BAC−EV)", vac2, "BAC − EAC(AC+(BAC−EV)) = EV − AC"],
        ["Sisa pekerjaan (BAC−EV)", ev.bac - ev.ev, "Rp — BAC − EV"],
        ["TCPI", dash(tcpiV), "(BAC − EV) / (BAC − AC)"],
        ["CPI", dash(cpiV), "EV / AC"],
      ],
    },
  ];
  return doc(ctx, "48", "Proyeksi biaya akhir", "Pengendalian", "Proyeksi biaya akhir proyek dari EVM dengan dua varian rumus EAC berlabel.",
    sections, { blockers, traces });
};

// ---------- 49 Cash flow aktual ----------
const report49: ReportBuilder = (ctx) => {
  const { p } = ctx;
  const flow = cashFlow(p);
  const leaves = leavesAt(ctx);
  const com = p.commercial ?? {};
  const hasCommercial = (com.actualEntries?.length ?? 0) > 0 || (com.terms?.length ?? 0) > 0 || (com.payments?.length ?? 0) > 0;
  const traces = [
    "Cash flow aktual: cashFlow(p) — planned = rencana biaya langsung linear per minggu (pembanding berlabel rencana, basis totalDirect); actual = actualEntries per minggu; billing = terms.net per minggu; payment = payments.amount per minggu; net = payment − actual; cumulative = kumulatif net.",
  ];
  if (!leaves.length && !hasCommercial) {
    return doc(ctx, "49", "Cash flow aktual", "Pengendalian", "Arus kas mingguan aktual: biaya aktual, tagihan, pembayaran, bersih, dan kumulatif.",
      [heldSection("Cash flow aktual ditahan", "Belum ada jadwal maupun entri komersial (actualEntries/terms/payments) — isi lebih dulu.")],
      { blockers: ["Belum ada aktivitas terjadwal maupun entri komersial — arus kas tidak dapat disajikan."], traces });
  }
  const sections: Section[] = [{
    title: "Cash flow mingguan",
    columns: [
      { label: "Minggu ke-", kind: "num" }, { label: "Tanggal mulai", kind: "date" },
      money("Rencana planned (Rp)"), money("Aktual (Rp)"), money("Tagihan billing neto (Rp)"),
      money("Pembayaran (Rp)"), money("Bersih net (Rp)"), money("Kumulatif (Rp)"),
    ],
    rows: flow.map((w) => [w.week + 1, dateOf(ctx, w.week), w.planned, w.actual, w.billing, w.payment, w.net, w.cumulative]),
    foot: [[
      "TOTAL", "",
      scl(sumOf(flow.map((w) => w.planned)), 2), scl(sumOf(flow.map((w) => w.actual)), 3),
      scl(sumOf(flow.map((w) => w.billing)), 4), scl(sumOf(flow.map((w) => w.payment)), 5),
      scl(sumOf(flow.map((w) => w.net)), 6),
      flow.length ? flow[flow.length - 1].cumulative : 0,
    ]],
  }];
  return doc(ctx, "49", "Cash flow aktual", "Pengendalian", "Arus kas mingguan aktual: biaya aktual, tagihan, pembayaran, bersih, dan kumulatif.",
    sections, { traces });
};

// ---------- 50 Final Account ----------
const report50: ReportBuilder = (ctx) => {
  const { p, sum } = ctx;
  const terms = p.commercial?.terms ?? [];
  const payments = p.commercial?.payments ?? [];
  const paidByTerm = new Map<string, number>();
  for (const pay of payments) {
    const amt = num(pay.amount) ?? 0;
    paidByTerm.set(pay.termId, (paidByTerm.get(pay.termId) ?? 0) + amt);
  }
  const totalGross = sumOf(terms.map((t) => num(t.gross) ?? 0));
  const totalRetention = sumOf(terms.map((t) => num(t.retention) ?? 0));
  const totalDp = sumOf(terms.map((t) => num(t.downPayment) ?? 0));
  const totalNet = sumOf(terms.map((t) => num(t.net) ?? 0));
  const totalPaid = sumOf(payments.map((x) => num(x.amount) ?? 0));
  const sisa = totalNet - totalPaid;
  const traces = [
    "Final Account: rekonsiliasi dari p.commercial.terms (gross/retention/downPayment/net) dan p.commercial.payments.amount; nilai kontrak = sum.a dari summarize() (sebelum pajak).",
    "Status pelepasan: hanya dinyatakan lunas tagihan neto bila payments menutup total tagih neto; model tidak memiliki entri pelepasan retensi terpisah, sehingga pelepasan retensi tidak dinyatakan terjadi hanya dari payments.",
  ];
  const blockers: string[] = [];
  if (!payments.length) blockers.push("Final account ditahan: belum ada pembayaran tercatat (payments kosong) — catat pembayaran per termin sebelum menyatakan sisa/lunas.");
  if (!terms.length) blockers.push("Final account ditahan: belum ada termin/tagihan tercatat (terms kosong) — terbitkan termin dari opname lebih dulu.");
  if (terms.length && payments.length && sisa < 0) blockers.push(`Pembayaran melebihi total tagih neto sebesar Rp${Math.abs(sisa)} — periksa kembali payments/terms.`);
  const status = !terms.length
    ? "Belum dapat dinyatakan lunas — belum ada termin/tagihan tercatat."
    : !payments.length
      ? `Belum lunas — belum ada pembayaran tercatat; sisa tagih neto Rp${sisa}, retensi Rp${totalRetention} ditahan pada termin, pelepasan belum dapat dinyatakan.`
      : sisa > 0
        ? `Belum lunas — sisa tagih neto Rp${sisa}; retensi Rp${totalRetention} ditahan pada termin, pelepasan belum dinyatakan.`
        : `Lunas tagihan neto — pembayaran menutup total tagih neto; retensi Rp${totalRetention} ditahan pada termin dan pelepasan retensi tidak dinyatakan terjadi dari payments (model tidak memiliki entri pelepasan retensi terpisah).`;
  if (!terms.length && !payments.length) {
    return doc(ctx, "50", "Final Account", "Pengendalian", "Rekonsiliasi akhir tagihan termin terhadap pembayaran dan nilai kontrak.",
      [heldSection("Final Account ditahan", "Belum ada termin maupun pembayaran tercatat — catat termin dari opname dan pembayaran per termin lebih dulu.")],
      { blockers, traces, terbilang: null });
  }
  const sections: Section[] = [
    {
      title: "Rekonsiliasi final",
      columns: [{ label: "Uraian", kind: "text" }, money("Nilai (Rp)"), { label: "Keterangan", kind: "text" }],
      rows: [
        ["Nilai kontrak (sum.a — sebelum pajak)", sum.a, "summarize().a"],
        ["Total gross termin", totalGross, "Σ terms.gross"],
        ["Selisih total gross termin − nilai kontrak (sum.a)", totalGross - sum.a, "gross termin dikurangi sum.a"],
        ["Total tagih neto (termin.net)", totalNet, "Σ terms.net"],
        ["Total dibayar (payments.amount)", totalPaid, "Σ payments.amount"],
        ["Sisa tagihan neto belum dibayar", sisa, "total tagih neto − total dibayar"],
        ["Total retensi ditahan (termin.retention)", totalRetention, "Σ terms.retention"],
        ["Total downPayment termin", totalDp, "Σ terms.downPayment (potongan dari neto termin)"],
        ["Status pelunasan / pelepasan retensi", status, "lihat traces"],
      ],
    },
    {
      title: "Rincian termin",
      columns: [
        { label: "Termin", kind: "text" }, { label: "Minggu ke-", kind: "num" },
        money("Gross (Rp)"), money("Retensi (Rp)"), money("DownPayment (Rp)"), money("Neto (Rp)"),
        money("Dibayar (Rp)"), money("Sisa termin (Rp)"),
      ],
      rows: terms.map((t) => {
        const paid = paidByTerm.get(t.id) ?? 0;
        return [t.name, num(t.week) !== null ? (num(t.week) as number) + 1 : "—", num(t.gross) ?? 0, num(t.retention) ?? 0,
          num(t.downPayment) ?? 0, num(t.net) ?? 0, paid, (num(t.net) ?? 0) - paid];
      }),
      foot: terms.length ? [[
        "TOTAL", "",
        scl(totalGross, 2), scl(totalRetention, 3), scl(totalDp, 4), scl(totalNet, 5), scl(totalPaid, 6), sisa,
      ]] : [],
    },
  ];
  if (payments.length) {
    sections.push({
      title: "Rincian pembayaran",
      columns: [
        { label: "Minggu ke-", kind: "num" }, { label: "Termin", kind: "text" },
        money("Jumlah (Rp)"), { label: "Catatan", kind: "text" },
      ],
      rows: payments.map((x) => {
        const term = terms.find((t) => t.id === x.termId);
        return [num(x.week) !== null ? (num(x.week) as number) + 1 : "—", term ? `${term.name} (${x.termId})` : x.termId, num(x.amount) ?? 0, x.note ?? ""];
      }),
      foot: [["TOTAL", "", scl(totalPaid, 2), ""]],
    });
  }
  return doc(ctx, "50", "Final Account", "Pengendalian", "Rekonsiliasi akhir tagihan termin terhadap pembayaran dan nilai kontrak.",
    sections, { blockers, traces, terbilang: terms.length ? totalNet : null, signRole: p.info.pemilik || undefined });
};

export const G6: Record<string, ReportBuilder> = {
  "44": report44,
  "45": report45,
  "46": report46,
  "47": report47,
  "48": report48,
  "49": report49,
  "50": report50,
};
