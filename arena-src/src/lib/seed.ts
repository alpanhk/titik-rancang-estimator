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
  resources,
  revisions,
  syncEvents,
} from "@/db/schema";
import { defaultDocuments } from "@/lib/docs";
import { buildBaselineSnapshot, computeBundle, type Bundle } from "@/lib/calc";
import { addDaysISO } from "@/lib/format";
import { eq } from "drizzle-orm";

/**
 * Data simulasi penerimaan (bagian 9 prompt).
 * Dinding 10 × 3 m, bukaan 1 × 2 m → luas bersih Revit 28 m².
 * Cat manual 2 m² → gabungan 30 m². HSP cat Rp50.000/m².
 * Mobilisasi 1 LS Rp750.000 → total Rp2.250.000 (baseline).
 * Minggu 1: rencana 66,67%; realisasi disetujui 12 m² → 60,00%; deviasi −6,67 pp.
 */
export async function seedDemoProject(options?: { name?: string }): Promise<number> {
  return db.transaction(async (tx) => {
    const startDate = "2026-01-05";

    const [project] = await tx
      .insert(projects)
      .values({
        name: options?.name ?? "Contoh Penerimaan — Pengecatan Dinding Gedung A",
        code: "TR-DEMO-01",
        owner: "Dinas Pekerjaan Umum Kota Bandung",
        consultant: "PT Titik Rancang Konsultan",
        location: "Kota Bandung, Jawa Barat",
        pricePeriod: "Januari 2026",
        profile: "swasta",
        packageProfile: "internal",
        templateName: "Netral Profesional",
        dataStatus: "simulasi",
        startDate,
        revNo: 1,
        overheadPct: 0,
        profitPct: 0,
        smkkPct: 0,
        taxPct: 0,
        roundingStep: 1,
        modelName: "TR-Demo-Pengecatan.rvt",
        modelPath: "C:\\Contoh\\TR-Demo-Pengecatan.rvt",
        modelSavedAt: new Date(),
        lastSyncAt: new Date(),
        syncMode: "otomatis",
        scopeNote:
          "Seluruh model host, level Lantai 1, disiplin Arsitektur, fase Existing + New Construction. Model tertaut tidak disertakan.",
        assumptions:
          "Pengecatan satu sisi bidang dalam (interior). Bukaan dikurangi satu kali pada luas bersih Revit. Tidak ada pekerjaan plester/acian pada contoh ini. Harga belum termasuk pajak.",
        exclusions:
          "Pekerjaan struktur, mekanikal, elektrikal, pekerjaan luar, dan pengadaan material di luar lingkup model contoh.",
      })
      .returning();

    const elementRows = await tx
      .insert(elements)
      .values([
        {
          projectId: project.id,
          uniqueId: "8b7a1f0c-4d21-4a63-9e0f-000000000101",
          category: "Dinding",
          family: "Dinding Dasar",
          typeName: "Dinding Bata Ringan 150 mm",
          level: "Lantai 1",
          locationLabel: "Gedung A — Ruang Rapat, sisi utara",
          discipline: "Arsitektur",
          workset: "Arsitektur",
          linkName: "Model Utama (host)",
          length: 10,
          height: 3,
          grossArea: 30,
          openingArea: 2,
          netArea: 28,
          material: "Bata ringan + plester + cat",
        },
        {
          projectId: project.id,
          uniqueId: "8b7a1f0c-4d21-4a63-9e0f-000000000102",
          category: "Pintu",
          family: "Pintu Tunggal",
          typeName: "Pintu Kayu 900 × 2000",
          level: "Lantai 1",
          locationLabel: "Gedung A — Ruang Rapat, sisi utara",
          discipline: "Arsitektur",
          workset: "Arsitektur",
          linkName: "Model Utama (host)",
          length: 2,
          height: 1,
          grossArea: 2,
          openingArea: 2,
          netArea: 0,
          material: "Kayu",
        },
        {
          projectId: project.id,
          uniqueId: "8b7a1f0c-4d21-4a63-9e0f-000000000103",
          category: "Kolom Struktur",
          family: "Kolom Beton Persegi",
          typeName: "K1 300 × 300",
          level: "Lantai 1",
          locationLabel: "Gedung A — Grid B2",
          discipline: "Struktur",
          workset: "Struktur",
          linkName: "Model Utama (host)",
          length: 4,
          height: 0.3,
          grossArea: 1.2,
          openingArea: 0,
          netArea: 1.2,
          material: "Beton bertulang",
        },
        {
          projectId: project.id,
          uniqueId: "8b7a1f0c-4d21-4a63-9e0f-000000000104",
          category: "Dinding",
          family: "Dinding Dasar",
          typeName: "Dinding Bata Ringan 100 mm",
          level: "Lantai 1",
          locationLabel: "Gedung A — Ruang Servis",
          discipline: "Arsitektur",
          workset: "Arsitektur",
          linkName: "Arsitektur Lantai 1.rvt",
          length: 4,
          height: 3,
          grossArea: 12,
          openingArea: 0,
          netArea: 12,
          material: "Bata ringan",
          isLoaded: false,
        },
      ])
      .returning();

    const resourceRows = await tx
      .insert(resources)
      .values([
        {
          projectId: project.id,
          kind: "tenaga",
          code: "TK-01",
          name: "Pekerja",
          spec: "Tenaga kerja terampil pengecatan",
          unit: "orang-hari",
          price: 150000,
          location: "Kota Bandung",
          validFrom: "2026-01-01",
          supplier: "Mandor upah lokal",
          source: "Survei upah simulasi Januari 2026",
          includesTax: false,
          status: "belum-terverifikasi",
        },
        {
          projectId: project.id,
          kind: "bahan",
          code: "BH-01",
          name: "Cat tembok interior",
          spec: "Cat emulsi interior, kemasan 25 kg",
          unit: "liter",
          price: 140000,
          location: "Kota Bandung",
          validFrom: "2026-01-01",
          supplier: "Toko Bangunan Sinar Jaya (simulasi)",
          source: "Survei harga eceran simulasi",
          includesTax: false,
          transportCost: 0,
          status: "penawaran",
        },
        {
          projectId: project.id,
          kind: "alat",
          code: "AL-01",
          name: "Perancah ringan",
          spec: "Sewa harian",
          unit: "hari",
          price: 25000,
          location: "Kota Bandung",
          validFrom: "2026-01-01",
          supplier: "CV Sewa Alat (simulasi)",
          source: "Survei sewa simulasi",
          includesTax: false,
          status: "belum-terverifikasi",
        },
      ])
      .returning();

    const tenaga = resourceRows.find((r) => r.code === "TK-01")!;
    const bahan = resourceRows.find((r) => r.code === "BH-01")!;

    const analysisRows = await tx
      .insert(analyses)
      .values([
        {
          projectId: project.id,
          code: "AHSP-CAT-01",
          name: "Pengecatan dinding interior, satu lapis",
          unit: "m²",
          sourceRef: "AHSP simulasi pengujian — bukan dokumen resmi",
          edition: "Simulasi 2026",
          directReason: "",
          note: "Koefisien simulasi 0,10 orang-hari pekerja dan 0,25 liter cat per m².",
        },
        {
          projectId: project.id,
          code: "HARGA-LANGSUNG-01",
          name: "Mobilisasi dan demobilisasi (harga langsung penawaran)",
          unit: "LS",
          sourceRef: "Penawaran jasa mobilisasi simulasi",
          edition: "Januari 2026",
          directPrice: 750000,
          directReason:
            "Harga langsung dari penawaran penyedia; tidak dibuat AHSP palsu untuk item ini.",
          note: "",
        },
      ])
      .returning();

    const catAnalysis = analysisRows.find((a) => a.code === "AHSP-CAT-01")!;
    const mobAnalysis = analysisRows.find((a) => a.code === "HARGA-LANGSUNG-01")!;

    await tx.insert(analysisComponents).values([
      {
        analysisId: catAnalysis.id,
        resourceId: tenaga.id,
        kind: "tenaga",
        label: "Pekerja",
        unit: "orang-hari",
        coefficient: 0.1,
        sortOrder: 1,
      },
      {
        analysisId: catAnalysis.id,
        resourceId: bahan.id,
        kind: "bahan",
        label: "Cat tembok interior",
        unit: "liter",
        coefficient: 0.25,
        sortOrder: 2,
      },
    ]);

    const itemRows = await tx
      .insert(items)
      .values([
        {
          projectId: project.id,
          code: "1.1",
          groupCode: "1",
          groupName: "Pekerjaan Persiapan",
          name: "Mobilisasi dan demobilisasi",
          unit: "LS",
          location: "Lokasi proyek",
          mode: "manual",
          method: "jumlah",
          analysisId: mobAnalysis.id,
          sortOrder: 10,
          notes: "Item manual tanpa elemen model.",
        },
        {
          projectId: project.id,
          code: "5.1",
          groupCode: "5",
          groupName: "Pekerjaan Finishing",
          name: "Pengecatan dinding interior, satu lapis (gabungan Revit + manual)",
          unit: "m²",
          location: "Gedung A — Lantai 1",
          mode: "gabungan",
          method: "luas_net",
          analysisId: catAnalysis.id,
          sortOrder: 50,
          notes: "Kontribusi model 28 m² + rincian manual 2 m² di sisi koridor.",
        },
      ])
      .returning();

    const mobItem = itemRows.find((i) => i.code === "1.1")!;
    const catItem = itemRows.find((i) => i.code === "5.1")!;
    const wall = elementRows[0];

    await tx.insert(contributions).values([
      {
        projectId: project.id,
        itemId: catItem.id,
        elementId: wall.id,
        kind: "revit",
        method: "luas_net",
        quantity: 28,
        unit: "m²",
        partLabel: "Sisi dalam (interior)",
        locationLabel: wall.locationLabel,
        formula:
          "Luas bersih Revit = (10,00 × 3,00) − 2,00 = 28,00 m². Bukaan 1 × 2 m dikurangi satu kali; nilai bersih tidak dikurangi lagi.",
        note: "Satu sisi bidang cat. Bukaan tidak diukur sebagai bidang.",
        actor: "Revit (Ambil Volume)",
      },
      {
        projectId: project.id,
        itemId: catItem.id,
        elementId: null,
        kind: "manual_add",
        method: "luas",
        quantity: 2,
        unit: "m²",
        partLabel: "Sisi koridor lantai 1",
        locationLabel: "Gedung A — Koridor lantai 1 (tidak termodelkan)",
        formula: "Hasil ukur langsung: 2,00 m × 1,00 m = 2,00 m²",
        note: "Bagian pekerjaan yang belum digambar.",
        evidence: "Foto ukur lapangan 2026-01-06",
        actor: "Estimator",
      },
      {
        projectId: project.id,
        itemId: mobItem.id,
        elementId: null,
        kind: "manual_add",
        method: "jumlah",
        quantity: 1,
        unit: "LS",
        partLabel: "Mobilisasi",
        locationLabel: "Lokasi proyek",
        formula: "Lump sum 1 LS sesuai penawaran",
        note: "Termasuk angkut alat dan direksi keet sementara.",
        evidence: "Penawaran penyedia (simulasi)",
        actor: "Estimator",
      },
    ]);

    const activityRows = await tx
      .insert(activities)
      .values([
        {
          projectId: project.id,
          code: "A-1.1",
          name: "Mobilisasi dan demobilisasi",
          startDate,
          durationDays: 3,
          predecessor: "",
          relation: "FS",
          calendar: "6 hari kerja",
          notes: "Selesai pada minggu 1.",
          sortOrder: 10,
        },
        {
          projectId: project.id,
          code: "A-5.1",
          name: "Pengecatan dinding interior",
          startDate: addDaysISO(startDate, 3),
          durationDays: 9,
          predecessor: "A-1.1",
          relation: "SS",
          lagDays: 1,
          calendar: "6 hari kerja",
          notes: "Dua minggu, distribusi rata 15 m² per minggu (rencana).",
          sortOrder: 20,
        },
      ])
      .returning();

    const mobActivity = activityRows.find((a) => a.code === "A-1.1")!;
    const catActivity = activityRows.find((a) => a.code === "A-5.1")!;

    await tx.insert(allocations).values([
      {
        projectId: project.id,
        activityId: mobActivity.id,
        itemId: mobItem.id,
        valueFraction: 1,
        plannedVolume: 1,
        pattern: "rata",
        note: "Milestone pembayaran mobilisasi selesai minggu 1.",
      },
      {
        projectId: project.id,
        activityId: catActivity.id,
        itemId: catItem.id,
        valueFraction: 1,
        plannedVolume: 30,
        pattern: "rata",
        note: "Rencana 15 m² minggu 1 dan 15 m² minggu 2.",
      },
    ]);

    await tx.insert(progressEntries).values([
      {
        projectId: project.id,
        itemId: mobItem.id,
        weekIndex: 1,
        measuredAt: "2026-01-09",
        volume: 1,
        isCumulative: true,
        status: "disetujui",
        evidence: "Berita acara mobilisasi 2026-01-09",
        inspector: "Pengawas Lapangan",
        note: "Mobilisasi selesai 100%.",
      },
      {
        projectId: project.id,
        itemId: catItem.id,
        weekIndex: 1,
        measuredAt: "2026-01-10",
        volume: 12,
        isCumulative: true,
        status: "disetujui",
        evidence: "Opname bersama minggu 1, lembar ukur OU-01",
        inspector: "Pengawas Lapangan",
        note: "Cat disetujui 12 m² dari rencana 15 m².",
      },
    ]);

    await tx.insert(documents).values(defaultDocuments().map((d) => ({ ...d, projectId: project.id })));

    await tx.insert(syncEvents).values([
      {
        projectId: project.id,
        kind: "ambil-volume",
        detail: "Ambil Volume awal: dinding D-01 luas bersih 28 m²; 1 elemen dipetakan, 3 elemen belum dipetakan.",
        beforeValue: "",
        afterValue: "28",
        actor: "Revit (Ambil Volume)",
      },
      {
        projectId: project.id,
        kind: "sinkron",
        detail: "Sinkron otomatis aktif. Pembacaan terakhir: tidak ada perubahan geometri.",
        beforeValue: "28",
        afterValue: "28",
        actor: "Sistem",
      },
    ]);

    await tx.insert(revisions).values({
      projectId: project.id,
      revNo: 1,
      label: "Rev.1 — Revisi kerja awal",
      kind: "kerja",
      note: "Penyusunan awal RAB, jadwal, dan baseline penerimaan.",
    });

    const componentRows = await tx.select().from(analysisComponents);
    const contributionRows = await tx.select().from(contributions).where(eq(contributions.projectId, project.id));
    const allocationRows = await tx.select().from(allocations).where(eq(allocations.projectId, project.id));
    const progressRows = await tx.select().from(progressEntries).where(eq(progressEntries.projectId, project.id));
    const documentRows = await tx.select().from(documents).where(eq(documents.projectId, project.id));

    const now = new Date();
    const bundle: Bundle = {
      project,
      elements: elementRows,
      items: itemRows,
      contributions: contributionRows,
      resources: resourceRows,
      analyses: analysisRows,
      components: componentRows.filter((c) => analysisRows.some((a) => a.id === c.analysisId)),
      activities: activityRows,
      allocations: allocationRows,
      progress: progressRows,
      baselines: [],
      syncEvents: [],
      documents: documentRows,
    };
    const result = computeBundle(bundle);
    const snapshot = buildBaselineSnapshot(bundle, result, "Baseline 0 — Rencana Awal (disetujui)", "Pemilik Pekerjaan");
    await tx.insert(baselines).values({
      projectId: project.id,
      label: snapshot.label,
      revNo: snapshot.revNo,
      totalValue: snapshot.totalValue,
      rabTotal: snapshot.rabTotal,
      approvedBy: snapshot.approvedBy,
      note: snapshot.note,
      active: true,
      snapshot: snapshot.snapshot,
    });
    await tx.update(projects).set({ updatedAt: now }).where(eq(projects.id, project.id));

    return project.id;
  });
}

/** Proyek uji panjang: 500 item RAB dan jadwal 52 minggu (uji cetak panjang). */
export async function seedStressProject(): Promise<number> {
  return db.transaction(async (tx) => {
    const startDate = "2026-02-02";
    const [project] = await tx
      .insert(projects)
      .values({
        name: "Uji Dokumen Panjang — Gedung Serbaguna 3 Lantai (500 item, 52 minggu)",
        code: "TR-UJI-500",
        owner: "Pemerintah Kota Contoh",
        consultant: "PT Titik Rancang Konsultan",
        location: "Kabupaten Contoh, Jawa Barat",
        pricePeriod: "Februari 2026",
        profile: "pu",
        packageProfile: "internal",
        templateName: "Netral Profesional",
        dataStatus: "simulasi",
        startDate,
        revNo: 1,
        overheadPct: 8,
        profitPct: 5,
        smkkPct: 2.5,
        taxPct: 11,
        roundingStep: 1000,
        modelName: "TR-Uji-500.rvt",
        modelPath: "C:\\Contoh\\TR-Uji-500.rvt",
        lastSyncAt: new Date(),
        scopeNote: "Seluruh model, semua level, disiplin Arsitektur dan Struktur.",
        assumptions: "Data simulasi untuk uji tata letak dokumen panjang. Persentase pajak bersifat contoh uji.",
        exclusions: "Tidak ada dokumen resmi; seluruh harga simulasi.",
      })
      .returning();

    const [resource] = await tx
      .insert(resources)
      .values({
        projectId: project.id,
        kind: "bahan",
        code: "BH-UJI",
        name: "Material uji",
        spec: "Material simulasi",
        unit: "m²",
        price: 250000,
        location: "Kabupaten Contoh",
        validFrom: "2026-02-01",
        supplier: "Pemasok Simulasi",
        source: "Data simulasi uji beban",
        status: "belum-terverifikasi",
      })
      .returning();

    const [analysis] = await tx
      .insert(analyses)
      .values({
        projectId: project.id,
        code: "AHSP-UJI-01",
        name: "Pekerjaan uji beban dokumen",
        unit: "m²",
        sourceRef: "Simulasi uji",
        edition: "2026",
        note: "Satu komponen simulasi.",
      })
      .returning();
    await tx.insert(analysisComponents).values({
      analysisId: analysis.id,
      resourceId: resource.id,
      kind: "bahan",
      label: resource.name,
      unit: "m²",
      coefficient: 1,
      sortOrder: 1,
    });

    const groups = [
      ["1", "Pekerjaan Persiapan"],
      ["2", "Pekerjaan Tanah"],
      ["3", "Pekerjaan Struktur"],
      ["4", "Pekerjaan Arsitektur"],
      ["5", "Pekerjaan Finishing"],
      ["6", "Pekerjaan Mekanikal Elektrikal Plumbing"],
      ["7", "Pekerjaan Luar dan Lansekap"],
    ];
    const itemValues = Array.from({ length: 500 }, (_, i) => {
      const group = groups[i % groups.length];
      return {
        projectId: project.id,
        code: `${group[0]}.${String(Math.floor(i / groups.length) + 1).padStart(3, "0")}`,
        groupCode: group[0],
        groupName: group[1],
        name: `Pekerjaan ${group[1].replace("Pekerjaan ", "").toLowerCase()} bagian ${String(i + 1).padStart(3, "0")} — uraian panjang untuk uji tata letak kolom dan pembungkusan baris`,
        unit: "m²",
        location: `Lantai ${(i % 3) + 1} — Zona ${String.fromCharCode(65 + (i % 4))}`,
        mode: "manual",
        method: "luas",
        analysisId: analysis.id,
        manualOnly: true,
        sortOrder: i + 1,
        notes: "Item uji beban.",
      };
    });
    const itemRows = await tx.insert(items).values(itemValues).returning();
    await tx.insert(contributions).values(
      itemRows.map((it, i) => ({
        projectId: project.id,
        itemId: it.id,
        elementId: null,
        kind: "manual_add",
        method: "luas",
        quantity: 10 + (i % 40),
        unit: "m²",
        partLabel: "Rincian uji",
        locationLabel: it.location,
        formula: `Volume uji ${10 + (i % 40)} m²`,
        actor: "Generator uji",
      })),
    );

    const activityValues = itemRows.map((it, i) => ({
      projectId: project.id,
      code: `A-${String(i + 1).padStart(3, "0")}`,
      name: `Kegiatan ${it.name}`,
      startDate: addDaysISO(startDate, (i % 52) * 7),
      durationDays: 6,
      predecessor: i % 52 === 0 ? "" : `A-${String(i).padStart(3, "0")}`,
      relation: "FS",
      calendar: "6 hari kerja",
      sortOrder: i + 1,
    }));
    const activityRows = await tx.insert(activities).values(activityValues).returning();
    await tx.insert(allocations).values(
      activityRows.map((act, i) => ({
        projectId: project.id,
        activityId: act.id,
        itemId: itemRows[i].id,
        valueFraction: 1,
        plannedVolume: 10 + (i % 40),
        pattern: "rata",
      })),
    );
    await tx.insert(documents).values(defaultDocuments().map((d) => ({ ...d, projectId: project.id })));
    await tx.insert(revisions).values({
      projectId: project.id,
      revNo: 1,
      label: "Rev.1 — Uji beban dokumen",
      kind: "kerja",
      note: "Proyek simulasi 500 item, 52 minggu.",
    });
    return project.id;
  });
}
