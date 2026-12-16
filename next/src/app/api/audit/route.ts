// Audit API lokal — validasi proyek & perhitungan RAB di sisi server tanpa menulis berkas/database apa pun.
// Aman untuk pemakaian lokal: hanya menerima host loopback, Content-Type JSON, ukuran & struktur terbatas,
// kunci berbahaya (__proto__/constructor/prototype) ditolak, dan respons hanya berisi agregat (bukan proyek penuh).
import { compute, summarize } from "@/domain/compute";
import { projectHealth } from "@/domain/integration";
import { VOL_KINDS } from "@/domain/volume";
import type { Ahsp, BbsRow, Project, Resource, VolRow, WorkItem } from "@/domain/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_ITEMS = 60_000;
const MAX_ROWS_PER_ITEM = 1_000;
const MAX_ENTRIES = 60_000;
const MAX_ISSUES_SAMPLE = 50;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isDangerous = (k: string) => k === "__proto__" || k === "constructor" || k === "prototype";
const hasDangerousKey = (o: Obj) => Object.keys(o).some(isDangerous);
const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length <= max ? v : null;
const fin = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;

function isLoopback(req: Request): boolean {
  const host = req.headers.get("host") ?? "";
  const name = (host || safeHostname(req.url)).replace(/:\d+$/, "").replace(/^\[(.*)\]$/, "$1").toLowerCase();
  return name === "localhost" || name === "127.0.0.1" || name === "::1" || name === "";
}
function safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
const deny = (status: number, error: string, extra?: Obj) =>
  Response.json({ ok: false, error, ...(extra ?? {}) }, { status, headers: { "cache-control": "no-store" } });

export function GET(req: Request) {
  if (!isLoopback(req)) return deny(403, "Endpoint audit hanya untuk host loopback (localhost).");
  return Response.json(
    {
      ok: true,
      service: "estimator-audit",
      schema: 6,
      methods: ["GET", "POST"],
      loopbackOnly: true,
      limits: { maxBodyBytes: MAX_BODY_BYTES, maxItems: MAX_ITEMS, maxRowsPerItem: MAX_ROWS_PER_ITEM },
      note: "POST meneruskan objek Project (JSON) dan mengembalikan ringkasan summarize() + projectHealth(). Tanpa database/penyimpanan.",
    },
    { headers: { "cache-control": "no-store" } },
  );
}

/** Validasi struktural + bangun ulang Project dari daftar putih bidang. Mengembalikan daftar galat (dibatasi pemanggil). */
function validateProject(raw: unknown, errors: string[]): Project | null {
  const err = (m: string) => errors.push(m);
  if (!isObj(raw)) {
    err("Body harus berupa objek Project.");
    return null;
  }
  if (hasDangerousKey(raw)) err("Kunci objek berbahaya tidak diizinkan.");
  const id = str(raw.id, 128) ?? "";
  if (!id) err("id proyek harus string 1–128 karakter.");
  if (!isObj(raw.info)) {
    err("info proyek wajib berupa objek.");
    return null;
  }
  const info = raw.info;
  if (hasDangerousKey(info)) err("info: kunci berbahaya tidak diizinkan.");
  const num = (o: Obj, k: string, dflt: number, min: number, max: number) => {
    if (o[k] === undefined) return dflt;
    const v = fin(o[k], min, max);
    if (v === null) err(`info.${k} harus angka ${min}–${max}.`);
    return v ?? dflt;
  };
  const infoOut: Project["info"] = {
    schema: 6,
    name: str(info.name, 300) ?? "",
    lokasi: str(info.lokasi, 300) ?? "",
    tahun: Math.round(num(info, "tahun", 2026, 1900, 2200)),
    pemilik: str(info.pemilik, 300) ?? "",
    sumberHarga: str(info.sumberHarga, 500) ?? "",
    acuan: str(info.acuan, 500) ?? "",
    overhead: num(info, "overhead", 0, 0, 500),
    profit: num(info, "profit", 0, 0, 500),
    ppn: num(info, "ppn", 0, 0, 100),
    durasi: num(info, "durasi", 0, 0, 100_000),
    minggu: num(info, "minggu", 0, 0, 100_000),
    luas: num(info, "luas", 0, 0, 100_000_000),
    lantai: num(info, "lantai", 0, 0, 10_000),
    ...(str(info.priceBookId, 64) ? { priceBookId: str(info.priceBookId, 64) as string } : {}),
  };
  if (info.name !== undefined && typeof info.name !== "string") err("info.name harus string.");
  if (info.priceBookId !== undefined && !infoOut.priceBookId) err("info.priceBookId harus string ≤64 karakter.");

  if (!Array.isArray(raw.items)) {
    err("items wajib berupa array.");
    return null;
  }
  if (raw.items.length > MAX_ITEMS) err(`items melebihi batas ${MAX_ITEMS}.`);
  const seen = new Set<string>();
  const items: WorkItem[] = [];
  raw.items.slice(0, MAX_ITEMS).forEach((it, idx) => {
    const at = `items[${idx}]`;
    if (!isObj(it) || hasDangerousKey(it)) return void err(`${at}: harus objek tanpa kunci berbahaya.`);
    const iid = str(it.id, 128);
    if (!iid) return void err(`${at}.id harus string 1–128 karakter.`);
    if (seen.has(iid)) return void err(`${at}.id ganda: ${iid}.`);
    seen.add(iid);
    const level = fin(it.level, -1000, 1000);
    const type = it.type === "group" || it.type === "item" ? it.type : null;
    if (level === null || !Number.isInteger(level) || level < 0 || level > 50) err(`${at}.level harus bilangan bulat 0–50.`);
    if (!type) err(`${at}.type harus "group" atau "item".`);
    const name = str(it.name, 1_000);
    if (name === null) err(`${at}.name harus string ≤1000 karakter.`);
    const optNum = (k: "price" | "qty"): number | undefined => {
      if (it[k] === undefined) return undefined;
      const v = fin(it[k], -1e15, 1e15);
      if (v === null) err(`${at}.${k} harus angka berhingga.`);
      return v ?? undefined;
    };
    const optStr = (k: "unit" | "ahsp" | "code" | "loc" | "cat" | "priceExpr" | "qtyExpr", max: number): string | undefined => {
      if (it[k] === undefined) return undefined;
      const v = str(it[k], max);
      if (v === null) err(`${at}.${k} harus string ≤${max} karakter.`);
      return v ?? undefined;
    };
    let vol: VolRow[] | undefined;
    if (it.vol !== undefined) {
      if (!Array.isArray(it.vol) || it.vol.length > MAX_ROWS_PER_ITEM) {
        err(`${at}.vol harus array ≤${MAX_ROWS_PER_ITEM} baris.`);
      } else {
        vol = [];
        it.vol.forEach((r, j) => {
          const rat = `${at}.vol[${j}]`;
          if (!isObj(r) || hasDangerousKey(r)) return void err(`${rat}: harus objek tanpa kunci berbahaya.`);
          const kind = typeof r.kind === "string" && r.kind in VOL_KINDS ? (r.kind as VolRow["kind"]) : null;
          if (!kind) return void err(`${rat}.kind tidak dikenal.`);
          const rid = str(r.id, 128);
          const n = fin(r.n, -1e12, 1e12);
          if (!rid || n === null) return void err(`${rat} memerlukan id (≤128) dan n numerik berhingga.`);
          const dim = (k: "p" | "l" | "l2" | "t" | "k"): number | undefined => {
            if (r[k] === undefined) return undefined;
            const v = fin(r[k], -1e12, 1e12);
            if (v === null) err(`${rat}.${k} harus angka berhingga.`);
            return v ?? undefined;
          };
          vol?.push({
            id: rid,
            ket: str(r.ket, 500) ?? "",
            kind,
            n,
            p: dim("p"),
            l: dim("l"),
            l2: dim("l2"),
            t: dim("t"),
            k: dim("k"),
            ...(r.src === "bim" ? { src: "bim" as const } : {}),
          });
        });
      }
    }
    let el: WorkItem["el"];
    if (it.el !== undefined) {
      if (!isObj(it.el) || hasDangerousKey(it.el)) err(`${at}.el harus objek tanpa kunci berbahaya.`);
      else {
        const cat = str(it.el.cat, 200);
        if (!cat) err(`${at}.el.cat harus string 1–200 karakter.`);
        else el = { cat, type: str(it.el.type, 200) ?? undefined, level: str(it.el.level, 200) ?? undefined };
      }
    }
    const measure = it.measure === "beton" || it.measure === "bekisting" || it.measure === "besi" ? it.measure : undefined;
    if (it.measure !== undefined && !measure) err(`${at}.measure harus beton|bekisting|besi.`);
    if (iid && level !== null && type && name !== null)
      items.push({
        id: iid,
        level,
        type,
        name,
        unit: optStr("unit", 64),
        ahsp: optStr("ahsp", 64),
        price: optNum("price"),
        priceExpr: optStr("priceExpr", 500),
        qty: optNum("qty"),
        qtyExpr: optStr("qtyExpr", 500),
        code: optStr("code", 200),
        loc: optStr("loc", 200),
        cat: optStr("cat", 200),
        vol,
        el,
        measure,
      });
  });

  const numRecord = (v: unknown, label: string) => {
    const out: Record<string, number> = {};
    if (v === undefined) return out;
    if (!isObj(v) || hasDangerousKey(v)) {
      err(`${label} harus objek angka tanpa kunci berbahaya.`);
      return out;
    }
    const keys = Object.keys(v);
    if (keys.length > MAX_ENTRIES) err(`${label} melebihi batas ${MAX_ENTRIES} entri.`);
    for (const k of keys.slice(0, MAX_ENTRIES)) {
      const n = fin(v[k], -1e15, 1e15);
      if (n === null) err(`${label}.${k} harus angka berhingga.`);
      else out[k] = n;
    }
    return out;
  };
  const strRecord = (v: unknown, label: string) => {
    const out: Record<string, string> = {};
    if (v === undefined) return out;
    if (!isObj(v) || hasDangerousKey(v)) {
      err(`${label} harus objek teks tanpa kunci berbahaya.`);
      return out;
    }
    const keys = Object.keys(v);
    if (keys.length > MAX_ENTRIES) err(`${label} melebihi batas ${MAX_ENTRIES} entri.`);
    for (const k of keys.slice(0, MAX_ENTRIES)) {
      const s = str(v[k], 10_000);
      if (s === null) err(`${label}.${k} harus string ≤10000 karakter.`);
      else out[k] = s;
    }
    return out;
  };
  const sched: Project["sched"] = {};
  if (raw.sched !== undefined) {
    if (!isObj(raw.sched) || hasDangerousKey(raw.sched)) err("sched harus objek tanpa kunci berbahaya.");
    else
      for (const [k, v] of Object.entries(raw.sched).slice(0, MAX_ENTRIES)) {
        const s = isObj(v) ? fin(v.start, -100_000, 100_000) : null;
        const d = isObj(v) ? fin(v.dur, -100_000, 100_000) : null;
        if (s === null || d === null) err(`sched.${k} memerlukan start & dur numerik berhingga.`);
        else sched[k] = { start: s, dur: d };
      }
  }

  const customResources: Resource[] = [];
  if (raw.customResources !== undefined) {
    if (!Array.isArray(raw.customResources) || raw.customResources.length > 10_000) err("customResources harus array ≤10000 entri.");
    else
      raw.customResources.forEach((r, i) => {
        if (!isObj(r) || hasDangerousKey(r)) return void err(`customResources[${i}] harus objek tanpa kunci berbahaya.`);
        const rid = str(r.id, 128);
        const name = str(r.name, 500);
        const unit = str(r.unit, 64);
        const price = fin(r.price, -1e15, 1e15);
        const kind = r.kind === "upah" || r.kind === "bahan" || r.kind === "alat" ? r.kind : null;
        if (!rid || !name || !unit || price === null || !kind) return void err(`customResources[${i}] memerlukan id/name/unit/price/kind yang valid.`);
        customResources.push({ id: rid, kind, name, unit, price });
      });
  }
  const customAhsp: Ahsp[] = [];
  if (raw.customAhsp !== undefined) {
    if (!Array.isArray(raw.customAhsp) || raw.customAhsp.length > 10_000) err("customAhsp harus array ≤10000 entri.");
    else
      raw.customAhsp.forEach((a, i) => {
        if (!isObj(a) || hasDangerousKey(a) || !Array.isArray(a.comps) || a.comps.length > 1_000)
          return void err(`customAhsp[${i}] memerlukan comps array ≤1000 tanpa kunci berbahaya.`);
        const code = str(a.code, 64);
        const name = str(a.name, 500);
        const unit = str(a.unit, 64);
        if (!code || !name || !unit) return void err(`customAhsp[${i}] memerlukan code/name/unit.`);
        const comps: [string, number][] = [];
        a.comps.forEach((c, j) => {
          if (!Array.isArray(c) || c.length !== 2 || typeof c[0] !== "string" || c[0].length > 128 || fin(c[1], -1e12, 1e12) === null)
            err(`customAhsp[${i}].comps[${j}] harus [idSumberDaya, koefisienNumerik].`);
          else comps.push([c[0], c[1] as number]);
        });
        customAhsp.push({ code, name, unit, comps });
      });
  }
  const priceOv = numRecord(raw.priceOv, "priceOv");

  let bbs: BbsRow[] | undefined;
  if (raw.bbs !== undefined) {
    if (!Array.isArray(raw.bbs) || raw.bbs.length > MAX_ENTRIES) err(`bbs harus array ≤${MAX_ENTRIES} entri.`);
    else {
      bbs = [];
      raw.bbs.forEach((r, i) => {
        if (!isObj(r) || hasDangerousKey(r)) return void err(`bbs[${i}] harus objek tanpa kunci berbahaya.`);
        const gid = (k: string) => fin(r[k], -1e12, 1e12) ?? NaN;
        const row: BbsRow = {
          id: str(r.id, 128) ?? "",
          itemId: str(r.itemId, 128) ?? "",
          mark: str(r.mark, 200) ?? "",
          diameter: gid("diameter"),
          shape: str(r.shape, 200) ?? "",
          a: gid("a"),
          b: gid("b"),
          c: gid("c"),
          hook: gid("hook"),
          lap: gid("lap"),
          qty: gid("qty"),
        };
        if (!row.id || ![row.diameter, row.a, row.b, row.c, row.hook, row.lap, row.qty].every(Number.isFinite))
          err(`bbs[${i}] memerlukan id dan dimensi numerik berhingga (diameter,a,b,c,hook,lap,qty).`);
        else bbs?.push(row);
      });
    }
  }

  // schedule/commercial diteruskan secara terbatas (dipakai CPM/EVM); bim sengaja tidak diteruskan (audit RAB).
  let schedule: Project["schedule"];
  if (raw.schedule !== undefined) {
    if (!isObj(raw.schedule) || hasDangerousKey(raw.schedule)) err("schedule harus objek tanpa kunci berbahaya.");
    else {
      schedule = {};
      if (raw.schedule.dependencies !== undefined) {
        if (!Array.isArray(raw.schedule.dependencies) || raw.schedule.dependencies.length > MAX_ENTRIES)
          err(`schedule.dependencies harus array ≤${MAX_ENTRIES} entri.`);
        else {
          schedule.dependencies = [];
          raw.schedule.dependencies.forEach((d, i) => {
            if (!isObj(d) || hasDangerousKey(d)) return void err(`schedule.dependencies[${i}] harus objek tanpa kunci berbahaya.`);
            const from = str(d.from, 128);
            const to = str(d.to, 128);
            const lag = fin(d.lag, -100_000, 100_000);
            const type = d.type === "FS" || d.type === "SS" || d.type === "FF" || d.type === "SF" ? d.type : null;
            if (!from || !to || lag === null || !type) return void err(`schedule.dependencies[${i}] memerlukan from/to/type(FS|SS|FF|SF)/lag.`);
            schedule?.dependencies?.push({ id: str(d.id, 128) ?? `d${i}`, from, to, type, lag });
          });
        }
      }
      if (raw.schedule.calendar !== undefined) {
        const c = raw.schedule.calendar;
        if (!isObj(c) || hasDangerousKey(c)) err("schedule.calendar harus objek tanpa kunci berbahaya.");
        else {
          const wd = Array.isArray(c.workdays) ? c.workdays.filter((x): x is number => typeof x === "number" && Number.isFinite(x)) : [];
          const hol = Array.isArray(c.holidays) ? c.holidays.filter((x): x is string => typeof x === "string" && x.length <= 32).slice(0, 10_000) : [];
          schedule.calendar = { startDate: str(c.startDate, 64) ?? "2026-08-03", workdays: wd.length ? wd : [1, 2, 3, 4, 5, 6], holidays: hol };
        }
      }
      if (raw.schedule.crew !== undefined) schedule.crew = numRecord(raw.schedule.crew, "schedule.crew");
    }
  }
  let commercial: Project["commercial"];
  if (raw.commercial !== undefined) {
    if (!isObj(raw.commercial) || hasDangerousKey(raw.commercial)) err("commercial harus objek tanpa kunci berbahaya.");
    else {
      commercial = {
        retentionPct: fin(raw.commercial.retentionPct, 0, 100) ?? undefined,
        downPaymentPct: fin(raw.commercial.downPaymentPct, 0, 100) ?? undefined,
      };
      const entries = (v: unknown, label: string, fields: string[]): Obj[] => {
        if (v === undefined) return [];
        if (!Array.isArray(v) || v.length > MAX_ENTRIES) {
          err(`${label} harus array ≤${MAX_ENTRIES} entri.`);
          return [];
        }
        const out: Obj[] = [];
        const strFields = new Set(["activityId", "category", "note", "name", "termId"]);
        v.forEach((e, i) => {
          if (!isObj(e) || hasDangerousKey(e)) return void err(`${label}[${i}] harus objek tanpa kunci berbahaya.`);
          const o: Obj = { id: str(e.id, 128) ?? `e${i}` };
          let invalid = false;
          for (const f of fields) {
            if (strFields.has(f)) {
              o[f] = str(e[f], f === "note" ? 1000 : 200) ?? "";
              if (e[f] !== undefined && typeof e[f] !== "string") invalid = true;
            } else {
              o[f] = fin(e[f], -1e15, 1e15);
              if (o[f] === null) invalid = true;
            }
          }
          if (invalid) err(`${label}[${i}] memiliki bidang tidak valid.`);
          else out.push(o);
        });
        return out;
      };
      commercial = {
        retentionPct: commercial.retentionPct,
        downPaymentPct: commercial.downPaymentPct,
        actualEntries: entries(raw.commercial.actualEntries, "commercial.actualEntries", ["week", "activityId", "category", "amount", "note"]) as unknown as NonNullable<Project["commercial"]>["actualEntries"],
        opname: entries(raw.commercial.opname, "commercial.opname", ["week", "activityId", "pct", "note"]) as unknown as NonNullable<Project["commercial"]>["opname"],
        payments: entries(raw.commercial.payments, "commercial.payments", ["week", "termId", "amount", "note"]) as unknown as NonNullable<Project["commercial"]>["payments"],
      };
      // commercial.payments.termId dibaca sebagai string; terms tidak diteruskan apa adanya (dihitung ulang makeTerm di UI).
    }
  }

  const project: Project = {
    id: id || "audit",
    info: infoOut,
    items,
    notes: strRecord(raw.notes, "notes"),
    sched,
    prog: numRecord(raw.prog, "prog"),
    act: numRecord(raw.act, "act"),
    hasModel: false,
    priceOv: Object.keys(priceOv).length ? priceOv : undefined,
    customResources: customResources.length ? customResources : undefined,
    customAhsp: customAhsp.length ? customAhsp : undefined,
    bbs,
    schedule,
    commercial,
  };
  return errors.length ? null : project;
}

export async function POST(req: Request) {
  if (!isLoopback(req)) return deny(403, "Endpoint audit hanya untuk host loopback (localhost).");
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().includes("application/json")) return deny(415, "Content-Type harus application/json.");
  const len = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(len) && len > MAX_BODY_BYTES) return deny(413, `Body melebihi batas ${MAX_BODY_BYTES} byte.`, { maxBodyBytes: MAX_BODY_BYTES });
  let text: string;
  try {
    text = await req.text();
  } catch {
    return deny(400, "Body tidak dapat dibaca.");
  }
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) return deny(413, `Body melebihi batas ${MAX_BODY_BYTES} byte.`, { maxBodyBytes: MAX_BODY_BYTES });
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    return deny(400, "JSON tidak valid.");
  }
  const errors: string[] = [];
  const project = validateProject(raw, errors);
  if (!project) return deny(400, "Proyek tidak valid.", { errors: errors.slice(0, MAX_ISSUES_SAMPLE), errorCount: errors.length });
  const c = compute(project);
  const s = summarize(project);
  const h = projectHealth(project);
  const counts = { error: 0, warn: 0, info: 0 };
  for (const i of c.issues) counts[i.sev]++;
  return Response.json(
    {
      ok: true,
      projectId: project.id,
      itemCount: c.nItems,
      rowCount: c.rows.length,
      summary: {
        a: s.a,
        x: s.x,
        dpp: s.dpp,
        ppnRate: s.ppnRate,
        pajak: s.pajak,
        totalAkhir: s.totalAkhir,
        bulat: s.bulat,
        pembulatan: s.pembulatan,
        rap: s.rap,
        taxableItems: s.taxableItems,
        nonTaxItems: s.nonTaxItems,
      },
      health: { errors: h.errors, warnings: h.warnings, items: h.items, critical: h.critical, deps: h.deps, cpi: h.cpi, spi: h.spi, complete: h.complete },
      issues: { ...counts, sample: c.issues.slice(0, MAX_ISSUES_SAMPLE).map((i) => ({ sev: i.sev, msg: i.msg, itemId: i.id })) },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
