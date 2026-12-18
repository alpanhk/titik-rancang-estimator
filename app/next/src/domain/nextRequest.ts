// Builder DTO next_compute + pemetaan ringkasan (L20, dipindah dari adapters/compute pada L95).
// Server-safe (tanpa React/"use client"/invoke): dipakai adapters/compute (browser/desktop)
// DAN endpoint server src/app/api/audit — satu builder, satu mesin kanonis, tidak ada rumus ganda.
// Harga DTO adalah snapshot harga SEKALI di sini (K8): master hidup × faktor buku harga,
// KECUALI sumber daya yang terpin di snapshotProyek (L41/L95): hargaEfektif beku yang dipakai apa adanya.
import { AHSP_LIST, RESOURCES, priceBook } from "@/data/master";
import { hasNonppnSource, NEXT_COMPUTE_SCHEMA_VERSION } from "./n3canonical";
import type {
  NextComputeAnalysis,
  NextComputeRequest,
  NextComputeResource,
  NextComputeSuccess,
} from "./n3canonical";
import type { Ahsp, Project, Resource } from "./types";
import { volRowValue } from "./volume";

/** Label mesin untuk jalur kanonis sisi server (endpoint audit). Bukan label desktop/browser. */
export const AUDIT_ENGINE_LABEL = "Mesin: Kanonis TS (audit server)";
export const AUDIT_ENGINE_MODE = "canonical-ts-server";

export interface MasterOverride {
  id?: string;
  region?: string;
  period?: string;
  factorMetadata?: number;
  /** Sumber daya DTO yang SUDAH berupa snapshot harga (faktor sudah diterapkan pemanggil; lihat K8). */
  resources?: NextComputeResource[];
  analyses?: NextComputeAnalysis[];
}

export interface BuildNextComputeRequestOptions {
  /** "builtin" = pustaka NEXT bawaan sebagai master; null = master kosong (fixture); objek = master DTO dari pemanggil. Default "builtin". */
  master?: "builtin" | null | MasterOverride;
}

/** Harga beku snapshot proyek untuk satu sumber daya (L41/L95); undefined bila tak terpin. */
export function snapshotDtoPrice(project: Project, resourceId: string): number | undefined {
  return project.snapshotProyek?.hargaEfektif.find((e) => e.resourceId === resourceId)?.hargaEfektif;
}

function snapshotResource(r: Resource, factor: number, sourceDefault: string, project?: Project): NextComputeResource {
  const frozen = project ? snapshotDtoPrice(project, r.id) : undefined;
  return { code: r.id, name: r.name, unit: r.unit, kind: r.kind, price: frozen !== undefined ? frozen : r.price * factor, source: r.source ?? sourceDefault };
}

function snapshotAnalysis(a: Ahsp, sourceDefault: string): NextComputeAnalysis {
  return {
    code: a.code,
    name: a.name,
    unit: a.unit,
    // Tarif AHSP tersimpan UTUH (K1) — tidak ditimpa markup proyek; penerapannya yang dimatikan mesin.
    overhead: a.overhead ?? 0,
    roundComponents: a.roundComponents ?? false,
    group: "",
    source: sourceDefault,
    components: a.comps.map((c) => {
      const extra = (c as unknown[])[2];
      return { code: c[0], coef: c[1], divisor: typeof extra === "number" && isFinite(extra) ? extra : 1 };
    }),
  };
}

/**
 * Pemetaan satu arah Project (Next) -> DTO next_compute (N3-DTO §6): vol -> details/readings
 * (qty = volRowValue per baris), qty langsung -> overrideQty + reason tersintesis,
 * vol+qty -> vol menang + isu volume-source-duplicate, tarif AHSP disimpan, harga snapshot
 * = harga dasar x faktor buku harga SEKALI di sini (K8; compute tidak menerapkan faktor lagi) —
 * untuk sumber daya terpin snapshotProyek, hargaEfektif beku menggantikan hasil kali itu (L95).
 * priceOv dikirim terpisah dan tidak pernah menulis balik master/proyek asal.
 */
export function buildNextComputeRequest(
  project: Project,
  opts: BuildNextComputeRequestOptions = {},
): { request: NextComputeRequest; builderIssues: { id: string; sev: "error" | "warn" | "info"; code: string; msg: string }[] } {
  const builderIssues: { id: string; sev: "error" | "warn" | "info"; code: string; msg: string }[] = [];
  const book = priceBook(project.info.priceBookId);
  const factor = book.factor;
  const masterOpt = opts.master === undefined ? "builtin" : opts.master;
  let master: NextComputeRequest["master"];
  if (masterOpt === null) {
    master = { id: "", region: "", period: "", factorMetadata: 1, resources: [], analyses: [] };
  } else if (masterOpt === "builtin") {
    master = {
      id: book.id,
      region: book.region,
      period: book.period,
      factorMetadata: factor,
      resources: RESOURCES.map((r) => snapshotResource(r, factor, "master-next-builtin", project)),
      analyses: AHSP_LIST.map((a) => snapshotAnalysis(a, "master-next-builtin")),
    };
  } else {
    master = {
      id: masterOpt.id ?? "",
      region: masterOpt.region ?? "",
      period: masterOpt.period ?? "",
      factorMetadata: masterOpt.factorMetadata ?? 1,
      resources: masterOpt.resources ?? [],
      analyses: masterOpt.analyses ?? [],
    };
  }

  const items: NextComputeRequest["project"]["items"] = project.items.map((it) => {
    const vol = it.vol && it.vol.length ? it.vol : undefined;
    const details: NextComputeRequest["project"]["items"][number]["details"] = [];
    const readings: NextComputeRequest["project"]["items"][number]["readings"] = [];
    if (vol) {
      for (const row of vol) {
        const qty = volRowValue(row);
        if (row.src === "bim") {
          readings.push({
            key: `${it.id}/${row.id}`, uid: row.id, label: row.ket,
            level: it.el?.level ?? "", unit: it.unit ?? "", qty,
            source: "next-bim", stale: false, choice: 0, dimensions: null,
          });
        } else {
          details.push({ qty, location: "", note: `next-vol:${row.id}:${row.kind}:${row.ket}` });
        }
      }
      if (it.qty !== undefined && it.qty !== null) {
        builderIssues.push({
          id: it.id, sev: "warn", code: "volume-source-duplicate",
          msg: "qty langsung diabaikan; rincian vol adalah sumber aktif tunggal (K5)",
        });
      }
    }
    const dto: NextComputeRequest["project"]["items"][number] = {
      id: it.id,
      level: it.level,
      type: it.type,
      code: it.code ?? "",
      name: it.name,
      unit: it.unit ?? "",
      analysis: it.ahsp ?? "",
      price: it.price ?? 0,
      priceSource: "",
      source: it.source ?? "",
      location: it.loc ?? "",
      category: it.cat ?? "",
      details,
      readings,
    };
    if (!vol && it.qty !== undefined && it.qty !== null) {
      dto.overrideQty = it.qty;
      dto.reason = "next-direct-qty";
    }
    return dto;
  });

  const request: NextComputeRequest = {
    schemaVersion: NEXT_COMPUTE_SCHEMA_VERSION,
    projectId: project.id,
    info: {
      name: project.info.name,
      lokasi: project.info.lokasi,
      tahun: project.info.tahun,
      pemilik: project.info.pemilik,
      sumberHarga: project.info.sumberHarga,
      acuan: project.info.acuan,
    },
    master,
    local: {
      resources: (project.customResources ?? []).map((r) => snapshotResource(r, factor, "next-local", project)),
      analyses: (project.customAhsp ?? []).map((a) => snapshotAnalysis(a, "next-local")),
    },
    priceOv: { ...(project.priceOv ?? {}) },
    project: {
      name: project.info.name,
      address: project.info.lokasi,
      owner: project.info.pemilik,
      period: String(project.info.tahun),
      overhead: project.info.overhead || 0,
      profit: project.info.profit || 0,
      tax: project.info.ppn || 0,
      rounding: project.info.rounding ?? 1000,
      roundDown: project.info.roundDown ?? true,
      smkk: 0,
      items,
    },
  };
  return { request, builderIssues };
}

export interface VersionedSummary {
  /** A — subtotal sebelum pajak (direct + markup proyek sekali + smkk). */
  a: number;
  /** X — ppnExcluded kanonis (Token [NONPPN] pada Item.source; pra-markup). */
  x: number;
  dpp: number;
  ppnRate: number;
  pajak: number;
  /** Total sebelum pembulatan proyek (D pada rekap). */
  totalAkhir: number;
  /** Total sesudah pembulatan proyek kanonis (E pada rekap). */
  bulat: number;
  pembulatan: number;
  /** RAP basis komponen langsung kanonis. */
  rap: number;
  taxableItems: number;
  nonTaxItems: number;
  direct: number;
  markupAmount: number;
  totalBeforeRounding: number;
}

/** Peta respons kanonis (TS/Rust sama bentuknya) -> ringkasan tampil rekap/status/audit. */
export function summaryFromComputeSuccess(project: Project, response: NextComputeSuccess): VersionedSummary {
  let nonTaxItems = 0;
  let taxableItems = 0;
  for (const item of project.items) {
    if (item.type !== "item") continue;
    if (hasNonppnSource(item.source ?? "")) nonTaxItems++;
    else taxableItems++;
  }
  return {
    a: response.subtotal,
    x: response.ppnExcluded,
    dpp: response.taxBase,
    ppnRate: project.info.ppn || 0,
    pajak: response.taxAmount,
    totalAkhir: response.totalBeforeRounding,
    bulat: response.total,
    pembulatan: response.roundingApplied,
    rap: response.componentDirect,
    taxableItems,
    nonTaxItems,
    direct: response.direct,
    markupAmount: response.markupAmount,
    totalBeforeRounding: response.totalBeforeRounding,
  };
}
