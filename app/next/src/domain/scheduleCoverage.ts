import { activities, compute, type Act, type Computed } from "./compute";
import type { Project } from "./types";

export interface ScheduleCoverage {
  budget: number;
  scheduled: number;
  unscheduled: number;
  unscheduledItems: { itemId: string; name: string; amount: number; reason: string }[];
}

/** Basis biaya langsung (RAP), tanpa pajak. Setiap baris pekerjaan dihitung sekali. */
export function scheduleCoverage(p: Project, acts: readonly Act[] = activities(p, 0), c: Computed = compute(p), calendarValid = true): ScheduleCoverage {
  const leaves = new Set(acts.filter((a) => !a.summary && Number.isFinite(a.start) && a.start >= 0 && Number.isFinite(a.end) && a.end > a.start).map((a) => a.id));
  const covered = new Map<string, boolean>();
  const result: ScheduleCoverage = { budget: 0, scheduled: 0, unscheduled: 0, unscheduledItems: [] };
  // compute.rows mengikuti urutan hierarki RAB, induk selalu mendahului anak.
  for (const row of c.rows) {
    const included = calendarValid && (leaves.has(row.id) || (row.parent !== null && covered.get(row.parent) === true));
    covered.set(row.id, included);
    if (row.type !== "item") continue;
    result.budget += row.totalDirect;
    if (included) result.scheduled += row.totalDirect;
    else {
      result.unscheduled += row.totalDirect;
      const reason = !calendarValid
        ? "Tanggal mulai tidak sah"
        : p.sched?.[row.id]
          ? "Jadwal baris tidak sah (mulai negatif atau durasi kosong)"
          : row.parent === null
            ? "Pekerjaan bebas tanpa aktivitas jadwal"
            : "Tidak ada aktivitas jadwal yang mencakup pekerjaan";
      result.unscheduledItems.push({ itemId: row.id, name: row.name, amount: row.totalDirect, reason });
    }
  }
  return result;
}
