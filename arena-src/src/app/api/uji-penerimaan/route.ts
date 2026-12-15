import { db } from "@/db";
import {
  activities,
  allocations,
  analyses,
  analysisComponents,
  baselines,
  contributions,
  documents,
  elements,
  items,
  progressEntries,
  projects,
  publications,
  projectLocks,
  resources,
  revisions,
  syncEvents,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { seedDemoProject } from "@/lib/seed";
import { getBundle } from "@/lib/queries";
import { computeBundle } from "@/lib/calc";
import { round2 } from "@/lib/format";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Check = { skenario: string; harapan: string; nilai: string; lulus: boolean };

/**
 * Uji penerimaan otomatis (bagian 9). Membuat proyek sementara, menjalankan skenario,
 * memeriksa angka, lalu menghapus proyek sementara. Proyek kerja tidak tersentuh.
 */
export async function GET() {
  const tempId = await seedDemoProject({ name: "UJI OTOMATIS — jangan dipakai untuk proyek" });
  const checks: Check[] = [];
  const push = (skenario: string, harapan: string, nilai: string, lulus: boolean) =>
    checks.push({ skenario, harapan, nilai, lulus });

  try {
    const initial = await getBundle(tempId);
    if (!initial) throw new Error("Proyek uji gagal dimuat");
    const first = computeBundle(initial);
    const cat = first.items.find((it) => it.analysis?.analysis.name.toLowerCase().includes("pengecatan"));
    const mob = first.items.find((it) => it.item.unit === "LS");
    const week1 = first.schedule.weeks[0];

    push("Dinding 10 × 3 m dengan bukaan 1 × 2 m", "28 m²", `${cat?.revitQty ?? "—"} m²`, Math.abs((cat?.revitQty ?? 0) - 28) < 0.0001);
    push("Volume gabungan dengan cat manual 2 m²", "30 m²", `${cat?.usedVolume ?? "—"} m²`, Math.abs((cat?.usedVolume ?? 0) - 30) < 0.0001);
    push("HSP AHSP simulasi", "Rp50.000/m²", `Rp${cat?.hsp ?? "—"}`, Math.abs((cat?.hsp ?? 0) - 50000) < 0.01);
    push("Nilai cat 30 m²", "Rp1.500.000", `Rp${cat?.amount ?? "—"}`, Math.abs((cat?.amount ?? 0) - 1500000) < 0.01);
    push("Mobilisasi 1 LS", "Rp750.000", `Rp${mob?.amount ?? "—"}`, Math.abs((mob?.amount ?? 0) - 750000) < 0.01);
    push("Total awal + baseline", "Rp2.250.000", `Rp${first.rab.total}`, Math.abs(first.rab.total - 2250000) < 0.01);
    push("Rencana kumulatif minggu 1", "66,67%", `${week1?.planCum ?? "—"}%`, Math.abs((week1?.planCum ?? 0) - 66.6667) < 0.01);
    push("Aktual kumulatif minggu 1", "60,00%", `${week1?.actualCum ?? "—"}%`, Math.abs((week1?.actualCum ?? 0) - 60) < 0.01);
    push("Deviasi minggu 1", "−6,67 pp", `${week1?.deviation ?? "—"} pp`, Math.abs((week1?.deviation ?? 0) + 6.6667) < 0.01);
    push("Nilai prestasi minggu 1", "Rp1.350.000", `Rp${week1?.actualValue ?? "—"}`, Math.abs((week1?.actualValue ?? 0) - 1350000) < 0.01);

    // Skenario perubahan model: panjang dinding 12 m.
    const wall = initial.elements.find((e) => e.category === "Dinding" && e.linkName.includes("host"));
    if (!wall) throw new Error("Elemen dinding uji tidak ditemukan");
    const gross = round2(12 * (wall.height ?? 3));
    const net = round2(gross - (wall.openingArea ?? 0));
    await db.update(elements).set({ length: 12, grossArea: gross, netArea: net }).where(eq(elements.id, wall.id));
    await db
      .update(contributions)
      .set({ quantity: net })
      .where(and(eq(contributions.elementId, wall.id), eq(contributions.kind, "revit"), eq(contributions.projectId, tempId)));
    const afterChange = computeBundle((await getBundle(tempId))!);
    const catAfter = afterChange.items.find((it) => it.analysis?.analysis.name.toLowerCase().includes("pengecatan"));
    push("Dinding diubah menjadi 12 m — luas bersih Revit", "34 m²", `${catAfter?.revitQty ?? "—"} m²`, Math.abs((catAfter?.revitQty ?? 0) - 34) < 0.0001);
    push("Volume gabungan setelah perubahan", "36 m²", `${catAfter?.usedVolume ?? "—"} m²`, Math.abs((catAfter?.usedVolume ?? 0) - 36) < 0.0001);
    push("RAB kerja setelah perubahan", "Rp2.550.000", `Rp${afterChange.rab.total}`, Math.abs(afterChange.rab.total - 2550000) < 0.01);
    push("Baseline tetap", "Rp2.250.000", `Rp${afterChange.schedule.totalBase}`, Math.abs(afterChange.schedule.totalBase - 2250000) < 0.01);
    push("Progres lama tetap", "60,00%", `${first.schedule.weeks[0]?.actualCum}%`, Math.abs((afterChange.schedule.weeks[0]?.actualCum ?? 0) - 60) < 0.01);

    // Skenario revisi harga cat menjadi Rp160.000/liter.
    await db
      .update(resources)
      .set({ price: 160000 })
      .where(and(eq(resources.projectId, tempId), eq(resources.code, "BH-01")));
    const afterPrice = computeBundle((await getBundle(tempId))!);
    const catPriced = afterPrice.items.find((it) => it.analysis?.analysis.name.toLowerCase().includes("pengecatan"));
    push("HSP setelah harga cat Rp160.000", "Rp55.000/m²", `Rp${catPriced?.hsp ?? "—"}`, Math.abs((catPriced?.hsp ?? 0) - 55000) < 0.01);
    push("Nilai cat setelah harga baru", "Rp1.980.000", `Rp${catPriced?.amount ?? "—"}`, Math.abs((catPriced?.amount ?? 0) - 1980000) < 0.01);
    push("Total RAB kerja setelah harga baru", "Rp2.730.000", `Rp${afterPrice.rab.total}`, Math.abs(afterPrice.rab.total - 2730000) < 0.01);
    push("Baseline tetap setelah harga baru", "Rp2.250.000", `Rp${afterPrice.schedule.totalBase}`, Math.abs(afterPrice.schedule.totalBase - 2250000) < 0.01);

    // Idempotensi: membaca ulang tiga kali.
    const totals: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const repeat = computeBundle((await getBundle(tempId))!);
      totals.push(repeat.rab.total);
    }
    push("Sinkron/baca ulang 3 kali menghasilkan angka identik", "Rp2.730.000 ×3", totals.map((t) => `Rp${t}`).join(" = "), totals.every((t) => t === 2730000));

    // Rekonsiliasi backup vs RAB vs baseline.
    const backup = round2(afterPrice.items.reduce((acc, it) => acc + it.amount, 0));
    push("Backup volume = biaya langsung RAB", "Sama", `Rp${backup} = Rp${afterPrice.rab.direct}`, Math.abs(backup - afterPrice.rab.direct) < 0.01);

    const failed = checks.filter((c) => !c.lulus);
    return Response.json({
      ok: failed.length === 0,
      ringkasan: `${checks.length - failed.length}/${checks.length} pemeriksaan lulus`,
      catatan:
        "Proyek sementara dibuat dan dihapus otomatis. Uji ini membuktikan mesin kalkulasi dan penyimpanan; pemuatan add-in di Revit belum dibuktikan pada sandbox Linux ini.",
      pemeriksaan: checks,
      idProyekSementara: tempId,
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Uji gagal", pemeriksaan: checks },
      { status: 500 },
    );
  } finally {
    await db.delete(contributions).where(eq(contributions.projectId, tempId));
    await db.delete(progressEntries).where(eq(progressEntries.projectId, tempId));
    await db.delete(allocations).where(eq(allocations.projectId, tempId));
    await db.delete(activities).where(eq(activities.projectId, tempId));
    await db.delete(baselines).where(eq(baselines.projectId, tempId));
    const analysisRows = await db.select().from(analyses).where(eq(analyses.projectId, tempId));
    for (const a of analysisRows) {
      const comps = await db.select().from(analysisComponents).where(eq(analysisComponents.analysisId, a.id));
      if (comps.length > 0) await db.delete(analysisComponents).where(eq(analysisComponents.analysisId, a.id));
    }
    await db.delete(items).where(eq(items.projectId, tempId));
    await db.delete(analyses).where(eq(analyses.projectId, tempId));
    await db.delete(resources).where(eq(resources.projectId, tempId));
    await db.delete(elements).where(eq(elements.projectId, tempId));
    await db.delete(documents).where(eq(documents.projectId, tempId));
    await db.delete(publications).where(eq(publications.projectId, tempId));
    await db.delete(syncEvents).where(eq(syncEvents.projectId, tempId));
    await db.delete(revisions).where(eq(revisions.projectId, tempId));
    await db.delete(projectLocks).where(eq(projectLocks.projectId, tempId));
    await db.delete(projects).where(eq(projects.id, tempId));
  }
}
