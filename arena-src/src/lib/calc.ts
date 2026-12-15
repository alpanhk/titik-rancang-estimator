import {network} from "./cpm";
import type {
  ActivityRow,
  AllocationRow,
  AnalysisComponentRow,
  AnalysisRow,
  BaselineRow,
  ContributionRow,
  DocumentRow,
  ElementRow,
  ItemRow,
  ProgressRow,
  Project,
  ResourceRow,
  SyncEventRow,
} from "@/db/schema";
import {
  addDaysISO,
  diffDaysISO,
  mondayOf,
  percent,
  round2,
  round4,
  weekIndex,
  weekRange,
} from "@/lib/format";

export type Bundle = {
  project: Project;
  elements: ElementRow[];
  items: ItemRow[];
  contributions: ContributionRow[];
  resources: ResourceRow[];
  analyses: AnalysisRow[];
  components: AnalysisComponentRow[];
  activities: ActivityRow[];
  allocations: AllocationRow[];
  progress: ProgressRow[];
  baselines: BaselineRow[];
  syncEvents: SyncEventRow[];
  documents: DocumentRow[];
};

export type VolumeMode = "revit" | "manual" | "gabungan" | "ganti";

export const MODE_LABEL: Record<string, string> = {
  revit: "Revit",
  manual: "Manual",
  gabungan: "Gabungan",
  ganti: "Ganti total",
};

export const METHOD_LABEL: Record<string, string> = {
  jumlah: "Jumlah unit",
  panjang: "Panjang",
  luas: "Luas kotor",
  luas_net: "Luas bersih",
  volume: "Volume material",
  berat: "Berat",
  rumus: "Rumus turunan",
};

export type ComponentCalc = {
  id: number;
  kind: string;
  code: string;
  label: string;
  unit: string;
  coefficient: number;
  unitPrice: number;
  amount: number;
  note: string;
};

export type AnalysisCalc = {
  analysis: AnalysisRow;
  components: ComponentCalc[];
  hsp: number;
  isDirect: boolean;
};

export type ContributorCalc = {
  id: number;
  kind: string;
  label: string;
  quantity: number;
  unit: string;
  method: string;
  formula: string;
  location: string;
  note: string;
  evidence: string;
  active: boolean;
  stale: boolean;
  elementUniqueId: string | null;
  elementCategory: string | null;
  actor: string;
};

export type ItemCalc = {
  item: ItemRow;
  mode: VolumeMode;
  revitQty: number;
  addQty: number;
  deductQty: number;
  sourceTotal: number;
  usedVolume: number;
  volumeDelta: number;
  hsp: number;
  amount: number;
  analysis: AnalysisCalc | null;
  status: string;
  statusTone: "ok" | "warn" | "danger" | "neutral";
  flags: string[];
  contributors: ContributorCalc[];
  groupKey: string;
  groupLabel: string;
};

export type GroupCalc = {
  key: string;
  label: string;
  items: ItemCalc[];
  subtotal: number;
};

export type RabCalc = {
  direct: number;
  overhead: number;
  profit: number;
  smkk: number;
  other: number;
  subtotal: number;
  tax: number;
  rawTotal: number;
  rounding: number;
  total: number;
  groups: GroupCalc[];
  physicalWeightBase: number;
};

export type WeekCalc = {
  index: number;
  start: string;
  end: string;
  planPct: number;
  planCum: number;
  revisedPct: number;
  revisedCum: number;
  actualPct: number;
  actualCum: number;
  deviation: number;
  planValue: number;
  actualValue: number;
  reported: boolean;
};

export type ScheduleCalc = {
  weeks: WeekCalc[];
  activities: {
    activity: ActivityRow;
    items: { item: ItemCalc; plannedVolume: number; value: number; fraction: number }[];
    startWeek: number;
    endWeek: number;
    value: number;
    weight: number;
    critical: boolean;
    slackDays: number;
  }[];
  totalBase: number;
  weightsSum: number;
  unallocatedItems: ItemCalc[];
  milestones: number;
  baselineLabel: string | null;
};

export type ResourceNeed = {
  kind: string;
  code: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type Issue = {
  code: string;
  severity: "blokir" | "peringatan";
  section: string;
  message: string;
  href: string;
};

export type BaselineSnapshot = {
  version: 1;
  label: string;
  createdAt: string;
  items: { id: number; code: string; name: string; unit: string; volume: number; value: number }[];
  totalValue: number;
  rabTotal: number;
  weeks: { index: number; start: string; end: string; planValue: number; planCum: number }[];
  workDaysPerWeek: number;
};

export function computeAnalysis(
  analysis: AnalysisRow,
  components: AnalysisComponentRow[],
  resourceById: Map<number, ResourceRow>,
): AnalysisCalc {
  const rows = components
    .filter((c) => c.analysisId === analysis.id)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((c) => {
      const resource = c.resourceId ? resourceById.get(c.resourceId) : undefined;
      const unitPrice = round2(resource ? resource.price + (resource.transportCost ?? 0) : (c.unitPrice ?? 0));
      const amount = round2(c.coefficient * unitPrice);
      return {
        id: c.id,
        kind: c.kind,
        code: resource?.code ?? "—",
        label: resource ? resource.name : c.label,
        unit: resource?.unit ?? c.unit,
        coefficient: c.coefficient,
        unitPrice,
        amount,
        note: resource ? `${resource.spec}${resource.source ? ` · ${resource.source}` : ""}` : "Komponen lain",
      };
    });
  const hsp = analysis.directPrice !== null && analysis.directPrice !== undefined
    ? round2(analysis.directPrice)
    : round2(rows.reduce((acc, r) => acc + r.amount, 0));
  return { analysis, components: rows, hsp, isDirect: analysis.directPrice !== null && analysis.directPrice !== undefined };
}

export function computeItem(
  item: ItemRow,
  contributionsAll: ContributionRow[],
  elementsById: Map<number, ElementRow>,
  analyses: Map<number, AnalysisCalc>,
): ItemCalc {
  const contribs = contributionsAll.filter((c) => c.itemId === item.id);
  const sum = (kind: string) =>
    round4(
      contribs
        .filter((c) => c.kind === kind && c.active)
        .reduce((acc, c) => acc + (Number.isFinite(c.quantity) ? c.quantity : 0), 0),
    );
  const revitQty = sum("revit");
  const addQty = sum("manual_add");
  const deductQty = sum("manual_deduct");
  const sourceTotal = round4(revitQty + addQty - deductQty);
  const mode = (item.mode as VolumeMode) ?? "revit";
  let usedVolume = sourceTotal;
  if (mode === "revit") usedVolume = revitQty;
  else if (mode === "manual") usedVolume = round4(addQty - deductQty);
  else if (mode === "ganti") usedVolume = round4(item.overrideVolume ?? 0);
  usedVolume = round4(Math.max(0, usedVolume));

  const analysis = item.analysisId ? analyses.get(item.analysisId) ?? null : null;
  const hsp = analysis ? analysis.hsp : 0;
  const amount = round2(usedVolume * hsp);
  const flags: string[] = [];
  if (mode === "revit" && revitQty <= 0) flags.push("Belum ada kontribusi model");
  if (mode === "ganti" && !item.overrideReason) flags.push("Penggantian total tanpa alasan");
  if (!analysis) flags.push("Belum terhubung ke AHSP/harga satuan");
  else if (hsp <= 0) flags.push("HSP Rp0 — periksa HSD/koefisien");
  if (contribs.some((c) => c.stale)) flags.push("Kontribusi dari elemen/link tidak termuat (data lama)");
  const duplicateKeys = new Set<string>();
  for (const c of contribs.filter((c) => c.active && c.kind === "revit")) {
    const key = `${c.kind}:${c.elementId ?? "manual"}:${c.method}:${c.partLabel}`;
    if (duplicateKeys.has(key)) {
      flags.push("Kontribusi ganda terdeteksi pada elemen yang sama");
      break;
    }
    duplicateKeys.add(key);
  }
  if (usedVolume <= 0) flags.push("Volume nol atau tidak tersedia");

  let status = "Siap";
  let statusTone: ItemCalc["statusTone"] = "ok";
  if (mode === "ganti") {
    status = "Ganti total";
    statusTone = "neutral";
  }
  if (flags.length > 0) {
    status = "Perlu diperiksa";
    statusTone = "warn";
  }
  if (!analysis || usedVolume <= 0) {
    status = "Belum lengkap";
    statusTone = "danger";
  }

  const contributors: ContributorCalc[] = contribs.map((c) => {
    const element = c.elementId ? elementsById.get(c.elementId) : undefined;
    return {
      id: c.id,
      kind: c.kind,
      label:
        c.kind === "revit"
          ? `${element?.category ?? "Elemen"} · ${element?.typeName ?? "—"}`
          : c.kind === "manual_add"
            ? "Rincian manual (tambahan)"
            : "Pengurangan manual",
      quantity: c.quantity,
      unit: c.unit,
      method: c.method,
      formula: c.formula,
      location: c.locationLabel || element?.locationLabel || "",
      note: c.note,
      evidence: c.evidence,
      active: c.active,
      stale: c.stale,
      elementUniqueId: element?.uniqueId ?? null,
      elementCategory: element?.category ?? null,
      actor: c.actor,
    };
  });

  return {
    item,
    mode,
    revitQty,
    addQty,
    deductQty,
    sourceTotal,
    usedVolume,
    volumeDelta: mode === "ganti" ? round4(sourceTotal - usedVolume) : 0,
    hsp,
    amount,
    analysis,
    status,
    statusTone,
    flags,
    contributors,
    groupKey: item.groupCode,
    groupLabel: item.groupName,
  };
}

export function computeBundle(bundle: Bundle): {
  items: ItemCalc[];
  rab: RabCalc;
  schedule: ScheduleCalc;
  analysisMap: Map<number, AnalysisCalc>;
  resourceNeeds: ResourceNeed[];
  issues: Issue[];
  baseline: BaselineRow | null;
  mapping: { mapped: ElementRow[]; unmapped: ElementRow[] };
} {
  const resourceById = new Map(bundle.resources.map((r) => [r.id, r]));
  const analysisMap = new Map<number, AnalysisCalc>();
  for (const a of bundle.analyses) analysisMap.set(a.id, computeAnalysis(a, bundle.components, resourceById));
  const elementsById = new Map(bundle.elements.map((e) => [e.id, e]));

  const items = bundle.items
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code, "id"))
    .map((item) => computeItem(item, bundle.contributions, elementsById, analysisMap));

  const groupMap = new Map<string, GroupCalc>();
  for (const it of items) {
    const key = it.groupKey;
    if (!groupMap.has(key)) groupMap.set(key, { key, label: it.groupLabel, items: [], subtotal: 0 });
    const group = groupMap.get(key)!;
    group.items.push(it);
    group.subtotal = round2(group.subtotal + it.amount);
  }
  const groups = [...groupMap.values()].sort((a, b) => a.key.localeCompare(b.key, "id", { numeric: true }));
  const direct = round2(groups.reduce((acc, g) => acc + g.subtotal, 0));
  const p = bundle.project;
  const overhead = round2((direct * p.overheadPct) / 100);
  const profit = round2((direct * p.profitPct) / 100);
  const smkk = round2((direct * p.smkkPct) / 100);
  const other = 0;
  const subtotal = round2(direct + overhead + profit + smkk + other);
  const tax = round2((subtotal * p.taxPct) / 100);
  const rawTotal = round2(subtotal + tax);
  const step = Math.max(1, p.roundingStep || 1);
  const total = Math.round(rawTotal / step) * step;
  const rounding = round2(total - rawTotal);
  const rab: RabCalc = {
    direct,
    overhead,
    profit,
    smkk,
    other,
    subtotal,
    tax,
    rawTotal,
    rounding,
    total,
    groups,
    physicalWeightBase: direct,
  };

  const baseline = bundle.baselines.find((b) => b.active) ?? null;
  const schedule = computeSchedule(bundle, items, rab, baseline);

  // Kebutuhan sumber daya rencana (volume terjadwal × koefisien AHSP).
  const needMap = new Map<string, ResourceNeed>();
  for (const it of items) {
    if (!it.analysis || it.analysis.isDirect) continue;
    const volume = bundle.allocations.filter(a=>a.itemId===it.item.id).reduce((sum,a)=>sum+(a.plannedVolume??it.usedVolume*a.valueFraction),0);
    for (const comp of it.analysis.components) {
      if (comp.kind === "komponen_lain") continue;
      const key = `${comp.kind}:${comp.code}`;
      const existing = needMap.get(key);
      const qty = round4(comp.coefficient * volume);
      if (existing) {
        existing.quantity = round4(existing.quantity + qty);
        existing.amount = round2(existing.amount + qty * comp.unitPrice);
      } else {
        needMap.set(key, {
          kind: comp.kind,
          code: comp.code,
          name: comp.label,
          unit: comp.unit,
          quantity: qty,
          unitPrice: comp.unitPrice,
          amount: round2(qty * comp.unitPrice),
        });
      }
    }
  }

  const mappedElementIds = new Set(bundle.contributions.filter((c) => c.elementId).map((c) => c.elementId as number));
  const mapping = {
    mapped: bundle.elements.filter((e) => mappedElementIds.has(e.id)),
    unmapped: bundle.elements.filter((e) => !e.excluded && !mappedElementIds.has(e.id)),
  };

  const issues = buildIssues(bundle, items, rab, schedule, mapping, baseline);

  return { items, rab, schedule, analysisMap, resourceNeeds: [...needMap.values()], issues, baseline, mapping };
}

function patternWeights(pattern: string, count: number): number[] {
  if (count <= 0) return [];
  if (pattern === "depan") return Array.from({ length: count }, (_, i) => count - i);
  if (pattern === "belakang") return Array.from({ length: count }, (_, i) => i + 1);
  return Array.from({ length: count }, () => 1);
}

function computeSchedule(bundle: Bundle, items: ItemCalc[], rab: RabCalc, baseline: BaselineRow | null): ScheduleCalc {
  const project = bundle.project;
  const workDaysPerWeek = Math.max(1, project.workDays.split(",").filter(Boolean).length);
  const itemById = new Map(items.map((i) => [i.item.id, i]));
  const baselineSnap = baseline ? (baseline.snapshot as BaselineSnapshot) : null;
  const baseValues = new Map<number, number>();
  if (baselineSnap) for (const it of baselineSnap.items) baseValues.set(it.id, it.value);
  const baseVolumes = new Map<number, number>();
  if (baselineSnap) for (const it of baselineSnap.items) baseVolumes.set(it.id, it.volume);

  const totalBase = baselineSnap
    ? round2(baselineSnap.totalValue)
    : round2(items.reduce((acc, it) => acc + it.amount, 0));

  // Rencana per aktivitas (revisi aktif) dan penyimpanan nilai per item.
  const valueById = new Map<number, number>();
  for (const it of items) valueById.set(it.item.id, it.amount);

  const actCalcs: ScheduleCalc["activities"] = bundle.activities
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.startDate.localeCompare(b.startDate))
    .map((activity) => {
      const allocs = bundle.allocations.filter((a) => a.activityId === activity.id);
      const startWeek = Math.max(1, weekIndex(project.startDate, activity.startDate));
      const spanWeeks = Math.max(1, Math.ceil(activity.durationDays / workDaysPerWeek));
      const endWeek = startWeek + spanWeeks - 1;
      const actItems = allocs
        .map((alloc) => {
          const item = itemById.get(alloc.itemId);
          if (!item) return null;
          const fraction = alloc.valueFraction || 1;
          const plannedVolume = round4(alloc.plannedVolume ?? item.usedVolume * fraction);
          const baseValue = baseValues.get(item.item.id) ?? item.amount;
          const value = round2(baseValue * fraction);
          return { item, plannedVolume, value, fraction };
        })
        .filter((v): v is { item: ItemCalc; plannedVolume: number; value: number; fraction: number } => v !== null);
      const value = round2(actItems.reduce((acc, a) => acc + a.value, 0));
      const predecessors = activity.predecessor.split(",").map((s) => s.trim()).filter(Boolean);
      return {
        activity,
        items: actItems,
        startWeek,
        endWeek,
        value,
        weight: totalBase > 0 ? round4((value / totalBase) * 100) : 0,
        critical: predecessors.length === 0,
        slackDays: 0,
      };
    });

  const net=network(bundle.activities,project.startDate,project.workDays);const days=new Set(project.workDays.split(',').map(Number));
  const dates:string[]=[];let cur=project.startDate;const maxDay=Math.min(5000,Math.max(1,net.finish));
  for(let i=0;dates.length<=maxDay&&i<38000;i++,cur=addDaysISO(cur,1))if(days.has(new Date(cur+'T12:00:00Z').getUTCDay()))dates.push(cur);
  for(const act of actCalcs){const early=net.early.get(act.activity.code);act.critical=false;if(early===undefined||!dates[early])continue;act.slackDays=net.slack.get(act.activity.code)??0;act.critical=act.slackDays===0;act.startWeek=Math.max(1,weekIndex(project.startDate,dates[early]));act.endWeek=Math.max(act.startWeek,weekIndex(project.startDate,dates[Math.min(maxDay,early+Math.max(0,act.activity.durationDays-1))]));act.activity={...act.activity,startDate:dates[early]};}
  const plannedWeeks = actCalcs.reduce((acc, a) => Math.max(acc, a.endWeek), 1);
  const maxProgressWeek = bundle.progress.reduce((acc, p) => Math.max(acc, p.weekIndex), 1);
  const baselineWeeks = baselineSnap ? baselineSnap.weeks.length : 0;
  const weekCount = Math.max(2, plannedWeeks, maxProgressWeek, baselineWeeks);

  const planValues = new Array<number>(weekCount + 1).fill(0);
  const revisedValues = new Array<number>(weekCount + 1).fill(0);

  for (const act of actCalcs) {
    const spanWeeks = act.endWeek - act.startWeek + 1;
    for (const alloc of bundle.allocations.filter((x) => x.activityId === act.activity.id)) {
      const item = itemById.get(alloc.itemId);
      if (!item) continue;
      const fraction = alloc.valueFraction || 1;
      const baseValue = baseValues.get(item.item.id) ?? item.amount;
      const baseVolume = baseVolumes.get(item.item.id) ?? item.usedVolume;
      const plannedVolume = round4(alloc.plannedVolume ?? baseVolume * fraction);
      const weights = patternWeights(alloc.pattern, spanWeeks);
      const weightSum = weights.reduce((x, y) => x + y, 0) || 1;
      const allocBaseValue = round2(baseValue * fraction);
      const allocRevValue = round2(item.amount * fraction);
      weights.forEach((w, idx) => {
        const week = act.startWeek + idx;
        if (week > weekCount) return;
        planValues[week] += (allocBaseValue * w) / weightSum;
        revisedValues[week] += (allocRevValue * w) / weightSum;
      });
      void plannedVolume;
    }
    // Milestone tanpa alokasi biaya tidak menyumbang bobot.
  }

  // Baseline menyimpan distribusi yang disetujui, bukan hasil distribusi revisi kerja terbaru.
  const firstBaselineId=bundle.baselines.length?Math.min(...bundle.baselines.map(b=>b.id)):null;
  const approved=bundle.progress.filter(p=>p.status==='disetujui'&&(!baseline||p.baselineId===baseline.id||(p.baselineId==null&&baseline.id===firstBaselineId))).sort((a,b)=>a.weekIndex-b.weekIndex||a.measuredAt.localeCompare(b.measuredAt)||a.id-b.id);
  const cumulative=new Map<number,number>(); const weeks:WeekCalc[]=[]; let planCumValue=0, revisedCumValue=0,previousPct=0;
  for(let i=1;i<=weekCount;i++){
    const period=approved.filter(p=>p.weekIndex===i);for(const p of period)cumulative.set(p.itemId,p.isCumulative?p.volume:(cumulative.get(p.itemId)??0)+p.volume);
    const priorPlan=planCumValue;planCumValue=baselineSnap?(baselineSnap.weeks.find(w=>w.index===i)?.planValue??priorPlan):planCumValue+planValues[i];revisedCumValue+=revisedValues[i];
    const rows=baselineSnap?baselineSnap.items:items.map(it=>({id:it.item.id,value:it.amount,volume:it.usedVolume}));const earned=round2(rows.reduce((sum,it)=>sum+(it.volume>0?it.value*(cumulative.get(it.id)??0)/it.volume:0),0));
    const plan=totalBase>0?round2(planCumValue/totalBase*100):0;const actual=totalBase>0?round2(earned/totalBase*100):0;
    weeks.push({index:i,...weekRange(project.startDate,i),planPct:totalBase>0?round2((planCumValue-priorPlan)/totalBase*100):0,planCum:plan,revisedPct:rab.direct?round2(revisedValues[i]/rab.direct*100):0,revisedCum:rab.direct?round2(revisedCumValue/rab.direct*100):0,actualPct:round2(actual-previousPct),actualCum:actual,deviation:round2(actual-plan),planValue:round2(planCumValue),actualValue:earned,reported:period.length>0});previousPct=actual;
  }
  const allocatedItemIds = new Set(bundle.allocations.map((a) => a.itemId));
  const unallocatedItems = items.filter((it) => it.amount > 0 && !allocatedItemIds.has(it.item.id));
  const weightsSum = round4(actCalcs.reduce((acc, a) => acc + a.weight, 0));

  return {
    weeks,
    activities: actCalcs,
    totalBase,
    weightsSum,
    unallocatedItems,
    milestones: bundle.activities.filter((a) => a.milestone).length,
    baselineLabel: baseline?.label ?? null,
  };
}

function buildIssues(
  bundle: Bundle,
  items: ItemCalc[],
  rab: RabCalc,
  schedule: ScheduleCalc,
  mapping: { mapped: ElementRow[]; unmapped: ElementRow[] },
  baseline: BaselineRow | null,
): Issue[] {
  const list: Issue[] = [];
  for(const message of network(bundle.activities,bundle.project.startDate,bundle.project.workDays).errors)list.push({code:"J-05",severity:"blokir",section:"Jadwal",message,href:`/proyek/${bundle.project.id}/jadwal`});
  const project = bundle.project;
  if (mapping.unmapped.length > 0) {
    list.push({
      code: "M-01",
      severity: "peringatan",
      section: "Volume",
      message: `${mapping.unmapped.length} elemen dalam lingkup belum dipetakan atau dikecualikan.`,
      href: `/proyek/${project.id}/volume#belum-terpetakan`,
    });
  }
  for (const it of items) {
    if (it.flags.includes("Kontribusi ganda terdeteksi pada elemen yang sama")) {
      list.push({
        code: "M-02",
        severity: "blokir",
        section: "Volume",
        message: `Kontribusi ganda pada item ${it.item.code} ${it.item.name}.`,
        href: `/proyek/${project.id}/volume?item=${it.item.id}`,
      });
    }
    if (it.mode === "ganti" && !it.item.overrideReason) {
      list.push({
        code: "M-03",
        severity: "peringatan",
        section: "Volume",
        message: `Penggantian total ${it.item.code} belum memiliki alasan tertulis.`,
        href: `/proyek/${project.id}/volume?item=${it.item.id}`,
      });
    }
    if (!it.analysis) {
      list.push({
        code: "H-01",
        severity: "peringatan",
        section: "Harga",
        message: `Item ${it.item.code} belum memiliki AHSP atau harga satuan.`,
        href: `/proyek/${project.id}/harga?item=${it.item.id}`,
      });
    } else if (it.hsp <= 0) {
      list.push({
        code: "H-02",
        severity: "blokir",
        section: "Harga",
        message: `HSP ${it.item.code} bernilai nol tanpa penjelasan.`,
        href: `/proyek/${project.id}/harga?analysis=${it.item.analysisId ?? ""}`,
      });
    }
  }
  for (const r of bundle.resources) {
    if (r.price <= 0) {
      list.push({
        code: "H-03",
        severity: "blokir",
        section: "Harga",
        message: `HSD ${r.code} ${r.name} bernilai nol.`,
        href: `/proyek/${project.id}/harga#hsd`,
      });
    }
    if (!r.source) {
      list.push({
        code: "H-04",
        severity: "peringatan",
        section: "Harga",
        message: `HSD ${r.code} ${r.name} belum mencantumkan sumber harga.`,
        href: `/proyek/${project.id}/harga#hsd`,
      });
    }
  }
  if (!baseline) {
    list.push({
      code: "J-01",
      severity: "peringatan",
      section: "Jadwal",
      message: "Baseline jadwal belum ditetapkan; Kurva S rencana memakai revisi kerja.",
      href: `/proyek/${project.id}/jadwal`,
    });
  }
  if (schedule.unallocatedItems.length > 0) {
    list.push({
      code: "J-02",
      severity: "blokir",
      section: "Jadwal",
      message: `${schedule.unallocatedItems.length} item RAB belum dijadwalkan penuh.`,
      href: `/proyek/${project.id}/jadwal`,
    });
  }
  const reportingWeeks = bundle.progress.filter((p) => p.status === "disetujui" && !p.evidence);
  if (reportingWeeks.length > 0) {
    list.push({
      code: "J-03",
      severity: "peringatan",
      section: "Progres",
      message: `${reportingWeeks.length} catatan realisasi belum memiliki bukti.`,
      href: `/proyek/${project.id}/jadwal#realisasi`,
    });
  }
  if (bundle.baselines.length > 1) {
    list.push({
      code: "J-04",
      severity: "peringatan",
      section: "Jadwal",
      message: "Terdapat lebih dari satu baseline. Pastikan hanya satu baseline aktif yang dipakai kurva.",
      href: `/proyek/${project.id}/jadwal#baseline`,
    });
  }
  if (project.dataStatus === "simulasi") {
    list.push({
      code: "D-01",
      severity: "peringatan",
      section: "Dokumen",
      message: "Proyek memakai data simulasi. Publikasi final atas data simulasi diblokir.",
      href: `/proyek/${project.id}/dokumen`,
    });
  }
  const signed = bundle.documents.filter((d) => !d.checkedBy);
  if (signed.length > 0) {
    list.push({
      code: "D-02",
      severity: "peringatan",
      section: "Dokumen",
      message: `${signed.length} dokumen belum memiliki pemeriksa.`,
      href: `/proyek/${project.id}/dokumen`,
    });
  }
  const backupTotal = round2(items.reduce((acc, it) => acc + it.amount, 0));
  if (Math.abs(backupTotal - rab.direct) > 0.01) {
    list.push({
      code: "R-01",
      severity: "blokir",
      section: "RAB",
      message: "Selisih antara backup volume dan jumlah RAB.",
      href: `/proyek/${project.id}/rab`,
    });
  }
  return list;
}

export function buildBaselineSnapshot(bundle: Bundle, result: ReturnType<typeof computeBundle>, label: string, approvedBy: string): Omit<BaselineRow, "id" | "projectId" | "createdAt"> & { snapshot: BaselineSnapshot } {
  const workDaysPerWeek = Math.max(1, bundle.project.workDays.split(",").filter(Boolean).length);
  return {
    label,
    revNo: bundle.project.revNo,
    totalValue: result.schedule.totalBase,
    rabTotal: result.rab.total,
    approvedBy,
    note: "Rencana awal disetujui; imutabel terhadap perubahan volume kerja.",
    active: true,
    snapshot: {
      version: 1,
      label,
      createdAt: new Date().toISOString(),
      items: result.items.map((it) => ({
        id: it.item.id,
        code: it.item.code,
        name: it.item.name,
        unit: it.item.unit,
        volume: it.usedVolume,
        value: it.amount,
      })),
      totalValue: result.schedule.totalBase,
      rabTotal: result.rab.total,
      weeks: result.schedule.weeks.map((w) => ({
        index: w.index,
        start: w.start,
        end: w.end,
        planValue: w.planValue,
        planCum: w.planCum,
      })),
      workDaysPerWeek,
    },
  };
}

export function sCurvePath(
  weeks: { index: number; value: number }[],
  width: number,
  height: number,
  pad = 0,
): string {
  if (weeks.length === 0) return "";
  const maxIndex = Math.max(2, weeks.length);
  const stepX = (width - pad * 2) / (maxIndex - 1 || 1);
  return weeks
    .map((w, i) => {
      const x = pad + (w.index - 1) * stepX;
      const y = height - pad - (Math.max(0, Math.min(100, w.value)) / 100) * (height - pad * 2);
      return `${i === 0 ? "M" : "L"}${round2(x)} ${round2(y)}`;
    })
    .join(" ");
}

export function scheduleDurationLabel(activity: ActivityRow, projectStart: string): string {
  const end = addDaysISO(activity.startDate, Math.max(1, activity.durationDays) - 1);
  const weeks = Math.max(1, Math.ceil((diffDaysISO(activity.startDate, end) + 1) / 7));
  return `${activity.durationDays} hari · ${weeks} minggu`;
}

export function formatWeight(value: number): string {
  return percent(value, 2);
}

export { mondayOf, weekIndex };
