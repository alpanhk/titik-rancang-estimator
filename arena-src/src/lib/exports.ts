import ExcelJS from "exceljs";
import type { Bundle } from "@/lib/calc";
import { computeBundle } from "@/lib/calc";
import { terbilang } from "@/lib/format";

type Calc = ReturnType<typeof computeBundle>;

const MONEY = '"Rp"#,##0.00';
const NUM2 = "#,##0.00";

function setupSheet(wb: ExcelJS.Workbook, name: string, orientation: "portrait" | "landscape" = "portrait") {
  const ws = wb.addWorksheet(name, {
    pageSetup: { paperSize: 9, orientation, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.6, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } },
    views: [{ state: "frozen", ySplit: 6 }],
  });
  ws.headerFooter.oddFooter = "&L&8Titik Rancang Estimator&C&8&A&R&8Halaman &P dari &N";
  return ws;
}

function titleBlock(ws: ExcelJS.Worksheet, bundle: Bundle, kode: string, title: string, subtitle: string) {
  const p = bundle.project;
  ws.mergeCells("A1:E1");
  ws.getCell("A1").value = "TITIK RANCANG ESTIMATOR";
  ws.getCell("A1").font = { bold: true, size: 12 };
  ws.mergeCells("A2:E2");
  ws.getCell("A2").value = `${p.name} — ${kode} ${title}`;
  ws.getCell("A2").font = { bold: true, size: 14 };
  ws.mergeCells("A3:E3");
  ws.getCell("A3").value = `${subtitle} · ${p.code} · Rev.${p.revNo} · ${p.location} · Periode harga ${p.pricePeriod}`;
  ws.getCell("A3").font = { size: 9, color: { argb: "FF444444" } };
  ws.mergeCells("A4:E4");
  ws.getCell("A4").value = `Model: ${p.modelName} · Status data: ${p.dataStatus} · Template: ${p.templateName}`;
  ws.getCell("A4").font = { size: 9, color: { argb: "FF444444" } };
  ws.mergeCells("A5:E5");
  ws.getCell("A5").value = `Dicetak: ${new Date().toLocaleString("id-ID")} · Sumber angka: hasil perhitungan berversi 1`;
  ws.getCell("A5").font = { size: 8, color: { argb: "FF666666" } };
}

function headerRow(ws: ExcelJS.Worksheet, values: (string | number)[], row = 7) {
  const r = ws.getRow(row);
  r.values = values;
  r.font = { bold: true, size: 9 };
  r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9E7DF" } };
  r.border = { bottom: { style: "thin" } };
  return row;
}

function widths(ws: ExcelJS.Worksheet, cols: number[]) {
  cols.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
}

function docFallback(wb: ExcelJS.Workbook, bundle: Bundle, result: Calc, kode: string, title: string) {
  const ws = setupSheet(wb, "Ringkasan");
  titleBlock(ws, bundle, kode, title, "Ringkasan data");
  headerRow(ws, ["Keterangan", "Nilai"]);
  const rows: [string, string | number][] = [
    ["Proyek", bundle.project.name],
    ["Kode proyek", bundle.project.code],
    ["Lokasi", bundle.project.location],
    ["Periode harga", bundle.project.pricePeriod],
    ["Jumlah item RAB", result.items.length],
    ["Biaya langsung", result.rab.direct],
    ["Nilai akhir RAB", result.rab.total],
    ["Terbilang", terbilang(result.rab.total)],
    ["Baseline", result.baseline?.label ?? "belum ditetapkan"],
    ["Nilai dasar kurva", result.schedule.totalBase],
    ["Bobot aktivitas", result.schedule.weightsSum],
    ["Temuan pemblokir", result.issues.filter((i) => i.severity === "blokir").length],
  ];
  rows.forEach((r) => ws.addRow(r));
  widths(ws, [38, 62]);
  ws.getColumn(2).numFmt = "#,##0.00";
  ws.mergeCells(`A${ws.rowCount + 2}:B${ws.rowCount + 2}`);
  const note = ws.getCell(`A${ws.rowCount}`);
  note.value = "Berkas XLSX ini memuat data ringkasan. Dokumen naratif dan formulir tersedia pada pratinjau cetak PDF.";
  note.font = { italic: true, size: 9 };
  return wb;
}

export async function buildWorkbook(bundle: Bundle, result: Calc, kode: string): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad=true;
  wb.creator = "Titik Rancang Estimator";
  wb.created = new Date();
  const p = bundle.project;

  if (kode === "B1-04") {
    const ws = setupSheet(wb, "Rekapitulasi");
    titleBlock(ws, bundle, kode, "Rekapitulasi RAB", "Rekap kelompok dan komponen biaya");
    widths(ws, [10, 62, 20, 16]);
    const start = headerRow(ws, ["Kode", "Kelompok pekerjaan", "Subtotal (Rp)", "Bobot"]);
    let row = start + 1;
    result.rab.groups.forEach((g) => {
      const r = ws.getRow(row);
      r.values = [g.key, g.label, g.subtotal, result.rab.direct > 0 ? g.subtotal / result.rab.direct : 0];
      r.getCell(3).numFmt = MONEY;
      r.getCell(4).numFmt = "0.0000%";
      row += 1;
    });
    const directRow = row;
    const rd = ws.getRow(row);
    rd.values = ["A", "Jumlah biaya langsung", { formula: `SUM(C${start + 1}:C${directRow - 1})`,result:result.rab.direct }, { formula: `SUM(D${start + 1}:D${directRow - 1})`,result:result.rab.direct?1:0 }];
    rd.font = { bold: true };
    rd.getCell(3).numFmt = MONEY;
    rd.getCell(4).numFmt = "0.0000%";
    row += 1;
    const comps: [string, string, number, string][] = [
      ["B", "Biaya umum", p.overheadPct, `C${directRow}*${p.overheadPct / 100}`],
      ["C", "Keuntungan", p.profitPct, `C${directRow}*${p.profitPct / 100}`],
      ["D", "Biaya penerapan SMKK", p.smkkPct, `C${directRow}*${p.smkkPct / 100}`],
    ];
    comps.forEach(([code, label, pct, formula]) => {
      const r = ws.getRow(row);
      r.values = [code, `${label} (${pct}% dari biaya langsung)`, { formula:`ROUND(${formula},2)`,result:code==="B"?result.rab.overhead:code==="C"?result.rab.profit:result.rab.smkk }, null];
      r.getCell(3).numFmt = MONEY;
      row += 1;
    });
    const subtotalRow = row;
    const rs = ws.getRow(row);
    rs.values = ["E", "Subtotal (A+B+C+D)", { formula: `SUM(C${directRow}:C${row - 1})`,result:result.rab.subtotal }, null];
    rs.font = { bold: true };
    rs.getCell(3).numFmt = MONEY;
    row += 1;
    const rt = ws.getRow(row);
    rt.values = ["F", `Pajak (${p.taxPct}% dari subtotal)`, { formula: `ROUND(C${subtotalRow}*${p.taxPct / 100},2)`,result:result.rab.tax }, null];
    rt.getCell(3).numFmt = MONEY;
    row += 1;
    const rr = ws.getRow(row);
    rr.values = ["G", `Pembulatan (Rp${p.roundingStep})`, result.rab.rounding, null];
    rr.getCell(3).numFmt = MONEY;
    row += 1;
    const rf = ws.getRow(row);
    rf.values = ["", "NILAI AKHIR", { formula: `C${subtotalRow}+C${subtotalRow + 1}+C${subtotalRow + 2}`,result:result.rab.total }, null];
    rf.font = { bold: true, size: 12 };
    rf.getCell(3).numFmt = MONEY;
    row += 2;
    ws.mergeCells(`A${row}:D${row}`);
    ws.getCell(`A${row}`).value = `Terbilang: ${terbilang(result.rab.total)}`;
    ws.getCell(`A${row}`).font = { italic: true, size: 10 };
    ws.pageSetup.printTitlesRow = "1:7";
    return wb;
  }

  if (kode === "B1-05" || kode === "B1-06") {
    const withPrice = kode === "B1-05";
    const ws = setupSheet(wb, withPrice ? "RAB Terperinci" : "BOQ", "landscape");
    titleBlock(ws, bundle, kode, withPrice ? "RAB Terperinci" : "Daftar Kuantitas Tanpa Harga (BOQ)", withPrice ? "Volume, HSP, jumlah" : "BOQ penawaran — tanpa data harga internal");
    widths(ws, withPrice ? [8, 9, 58, 8, 12, 16, 18, 10] : [8, 9, 62, 8, 12, 8]);
    const headers = withPrice
      ? ["No", "Kode", "Uraian pekerjaan", "Satuan", "Volume", "HSP (Rp)", "Jumlah (Rp)", "Bobot"]
      : ["No", "Kode", "Uraian pekerjaan", "Satuan", "Volume", "Ket."];
    let row = headerRow(ws, headers);
    let no = 0;

    result.rab.groups.forEach((g) => {
      const groupRow=row+1;
      const gr = ws.getRow(++row);
      gr.values = withPrice ? ["", g.key, g.label.toUpperCase(), "", "", "", g.subtotal, null] : ["", g.key, g.label.toUpperCase(), "", "", "kelompok"];
      gr.font = { bold: true };
      gr.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F1EA" } };
      if (withPrice) gr.getCell(7).numFmt = MONEY;
      g.items.forEach((it) => {
        no += 1;
        const r = ws.getRow(++row);
        r.values = withPrice
          ? [no, it.item.code, `${it.item.name} — ${it.item.location}`, it.item.unit, it.usedVolume, it.hsp, it.amount, result.rab.direct > 0 ? it.amount / result.rab.direct : 0]
          : [no, it.item.code, `${it.item.name} — ${it.item.location}`, it.item.unit, it.usedVolume, ""];
        if(withPrice){r.getCell(7).value={formula:`ROUND(E${row}*F${row},2)`,result:it.amount};}
        r.getCell(5).numFmt = NUM2;
        if (withPrice) {
          r.getCell(6).numFmt = MONEY;
          r.getCell(7).numFmt = MONEY;
          r.getCell(8).numFmt = "0.0000%";
        }
      });
      if(withPrice)gr.getCell(7).value={formula:`SUM(G${groupRow+1}:G${row})`,result:g.subtotal};
    });
    const r = ws.getRow(++row);
    r.values = withPrice ? ["", "", "JUMLAH BIAYA LANGSUNG", "", "", "", { formula: `SUMIF(A8:A${row-1},">0",G8:G${row-1})`, result:result.rab.direct }, null] : ["", "", "JUMLAH", "", "", ""];
    r.font = { bold: true };
    if (withPrice) r.getCell(7).numFmt = MONEY;
    ws.pageSetup.printTitlesRow = "1:7";
    return wb;
  }

  if (kode === "B1-07") {
    const ws = setupSheet(wb, "Backup Volume", "landscape");
    titleBlock(ws, bundle, kode, "Backup Volume", "Perhitungan per elemen dan rincian manual");
    widths(ws, [9, 46, 22, 18, 12, 12, 12, 12, 12, 40]);
    let row = headerRow(ws, ["Kode", "Uraian", "Sumber", "Lokasi", "Metode", "Volume", "Satuan", "Tambahan", "Pengurangan", "Rumus / bukti"]);
    result.items.forEach((it) => {
      it.contributors.forEach((c) => {
        const r = ws.getRow(++row);
        r.values = [
          it.item.code,
          it.item.name,
          c.kind === "revit" ? `Revit · ${c.elementUniqueId ?? ""}` : `Manual ${c.kind === "manual_add" ? "+" : "−"}`,
          c.location,
          c.method,
          c.quantity,
          c.unit,
          c.kind === "manual_add" ? c.quantity : 0,
          c.kind === "manual_deduct" ? c.quantity : 0,
          c.formula || c.note,
        ];
        r.getCell(6).numFmt = NUM2;
        r.getCell(8).numFmt = NUM2;
        r.getCell(9).numFmt = NUM2;
      });
      const tot = ws.getRow(++row);
      tot.values = [it.item.code, `Total dipakai: ${it.item.name}`, "", "", it.item.mode, it.usedVolume, it.item.unit, it.addQty, it.deductQty, `Dari Revit ${it.revitQty}`];
      tot.font = { bold: true };
      tot.getCell(6).numFmt = NUM2;
      row += 0;
    });
    ws.pageSetup.printTitlesRow = "1:7";
    return wb;
  }

  if (kode === "B1-08") {
    const ws = setupSheet(wb, "AHSP");
    titleBlock(ws, bundle, kode, "Analisis Harga Satuan Pekerjaan (AHSP)", "Rincian komponen dan HSP");
    widths(ws, [8, 14, 40, 14, 12, 16, 18, 12]);
    let row = 7;
    result.analysisMap.forEach((calc) => {
      const a = calc.analysis;
      ws.mergeCells(`A${row}:H${row}`);
      const h = ws.getCell(`A${row}`);
      h.value = `${a.code} — ${a.name} (satuan hasil: ${a.unit}) · ${a.sourceRef} ${a.edition}`;
      h.font = { bold: true };
      h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F1EA" } };
      row += 1;
      headerRow(ws, ["Kode", "Jenis", "Komponen", "Satuan", "Koefisien", "HSD (Rp)", "Jumlah (Rp)", ""], row);
      row += 1;
      if (calc.isDirect) {
        const r = ws.getRow(row++);
        r.values = ["—", "harga langsung", a.directReason, a.unit, 1, calc.hsp, calc.hsp, ""];
        r.getCell(6).numFmt = MONEY;
        r.getCell(7).numFmt = MONEY;
      } else {
        calc.components.forEach((c) => {
          const r = ws.getRow(row++);
          r.values = [c.code, c.kind, c.label, c.unit, c.coefficient, c.unitPrice, { formula: `E${row - 1}*F${row - 1}`, result: c.amount }, ""];
          r.getCell(5).numFmt = "0.0000";
          r.getCell(6).numFmt = MONEY;
          r.getCell(7).numFmt = MONEY;
        });
      }
      const tot = ws.getRow(row++);
      tot.values = ["", "", "HSP per satuan hasil", a.unit, "", "", calc.hsp, ""];
      tot.font = { bold: true };
      tot.getCell(7).numFmt = MONEY;
      row += 1;
    });
    ws.pageSetup.printTitlesRow = "1:6";
    return wb;
  }

  if (kode === "B1-09" || kode === "B1-10") {
    const isHsd = kode === "B1-10";
    const ws = setupSheet(wb, isHsd ? "HSD" : "HSP", "landscape");
    titleBlock(ws, bundle, kode, isHsd ? "Daftar Harga Satuan Dasar" : "Daftar Harga Satuan Pekerjaan", isHsd ? "Upah, bahan, dan alat" : "HSP yang dipakai RAB");
    widths(ws, [12, 40, 22, 10, 18, 22, 20, 16, 14]);
    let row = headerRow(ws, isHsd ? ["Kode", "Nama", "Spesifikasi", "Satuan", "Harga", "Pemasok", "Sumber", "Berlaku", "Status"] : ["Kode", "Pekerjaan", "Analisis", "Satuan", "HSP", "Sumber", "Volume dipakai", "Jumlah", "Bobot"]);
    if (isHsd) {
      (["tenaga", "bahan", "alat"] as const).forEach((kind) => {
        const kr = ws.getRow(++row);
        kr.values = [kind === "tenaga" ? "TENAGA KERJA" : kind === "bahan" ? "BAHAN/MATERIAL" : "PERALATAN", "", "", "", "", "", "", "", ""];
        kr.font = { bold: true };
        kr.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF9F7F0" } };
        bundle.resources.filter((r) => r.kind === kind).forEach((r) => {
          const rr = ws.getRow(++row);
          rr.values = [r.code, r.name, r.spec, r.unit, r.price, r.supplier, r.source, r.validFrom, r.status];
          rr.getCell(5).numFmt = MONEY;
        });
      });
    } else {
      result.items.forEach((it) => {
        const rr = ws.getRow(++row);
        rr.values = [it.item.code, it.item.name, it.analysis?.analysis.code ?? "—", it.item.unit, it.hsp, it.analysis?.isDirect ? "harga langsung" : "AHSP", it.usedVolume, it.amount, result.rab.direct > 0 ? it.amount / result.rab.direct : 0];
        rr.getCell(5).numFmt = MONEY;
        rr.getCell(7).numFmt = NUM2;
        rr.getCell(8).numFmt = MONEY;
        rr.getCell(9).numFmt = "0.0000%";
      });
    }
    ws.pageSetup.printTitlesRow = "1:7";
    return wb;
  }

  if (kode === "B2-02" || kode === "B2-01") {
    const isCurve = kode === "B2-02";
    const ws = setupSheet(wb, isCurve ? "Kurva S" : "Jadwal", "landscape");
    titleBlock(ws, bundle, kode, isCurve ? "Kurva S, Deviasi dan Proyeksi" : "Jadwal Induk dan Gantt", `Baseline: ${result.baseline?.label ?? "belum ada"}`);
    widths(ws, [8, 14, 52, 10, 10, 16, 18, 16, 16, 16, 14]);
    if (isCurve) {
      let row = headerRow(ws, ["Minggu", "Mulai", "Selesai", "Rencana %", "Rencana kum %", "Revisi kum %", "Aktual kum %", "Deviasi (pp)", "Nilai prestasi", "Status", ""]);
      result.schedule.weeks.forEach((w) => {
        const r = ws.getRow(++row);
        r.values = [w.index, w.start, w.end, w.planPct / 100, w.planCum / 100, w.revisedCum / 100, w.reported ? w.actualCum / 100 : null, w.reported ? w.deviation : null, w.actualValue, w.reported ? (w.deviation < -1 ? "Terlambat" : w.deviation > 1 ? "Lebih cepat" : "Sesuai") : "Belum dilaporkan", ""];
        [4, 5, 6, 7].forEach((c) => (r.getCell(c).numFmt = "0.00%"));
        r.getCell(8).numFmt = "0.00";
        r.getCell(9).numFmt = MONEY;
      });
      const rc = ws.getRow(++row);
      rc.values = ["", "", "Kurva S terhubung ke kolom E (rencana) dan G (aktual disetujui).", "", "", "", "", "", "", "", ""];
      rc.font = { italic: true, size: 8 };
    } else {
      let row = headerRow(ws, ["Kode", "Aktivitas", "Mulai", "Durasi", "Pendahulu", "Nilai", "Bobot %", "Minggu", "Selesai minggu", "Kritis", "Kalender"]);
      result.schedule.activities.forEach((a) => {
        const r = ws.getRow(++row);
        r.values = [a.activity.code, a.activity.name, a.activity.startDate, a.activity.durationDays, a.activity.predecessor, a.value, a.weight, a.startWeek, a.endWeek, a.critical ? "Ya" : "Tidak", a.activity.calendar];
        r.getCell(6).numFmt = MONEY;
        r.getCell(7).numFmt = "0.00";
      });
    }
    ws.pageSetup.printTitlesRow = "1:7";
    return wb;
  }

  return docFallback(wb, bundle, result, kode, "Ringkasan dokumen");
}
