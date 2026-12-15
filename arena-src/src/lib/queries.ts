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
  syncEvents,
} from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { computeBundle, type Bundle } from "@/lib/calc";

export async function listProjects() {
  return db.select().from(projects).orderBy(desc(projects.updatedAt));
}

export type DatabaseClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function getProject(id: number, client:DatabaseClient=db) {
  if (!Number.isFinite(id)) return null;
  const rows = await client.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getBundle(projectId: number, client:DatabaseClient=db): Promise<Bundle | null> {
  if(client===db) return db.transaction(tx=>getBundle(projectId,tx),{isolationLevel:"repeatable read",accessMode:"read only"});
  const project = await getProject(projectId,client);
  if (!project) return null;
  const elementRows = await client.select().from(elements).where(eq(elements.projectId, projectId)).orderBy(asc(elements.category), asc(elements.uniqueId));
  const itemRows = await client.select().from(items).where(eq(items.projectId, projectId));
  const contributionRows = await client.select().from(contributions).where(eq(contributions.projectId, projectId)).orderBy(asc(contributions.id));
  const resourceRows = await client.select().from(resources).where(eq(resources.projectId, projectId)).orderBy(asc(resources.kind), asc(resources.code));
  const analysisRows = await client.select().from(analyses).where(eq(analyses.projectId, projectId)).orderBy(asc(analyses.code));
  const componentRows = await client.select({c:analysisComponents}).from(analysisComponents).innerJoin(analyses,eq(analysisComponents.analysisId,analyses.id)).where(eq(analyses.projectId,projectId)).orderBy(asc(analysisComponents.sortOrder),asc(analysisComponents.id)).then(v=>v.map(x=>x.c));
  const activityRows = await client.select().from(activities).where(eq(activities.projectId, projectId));
  const allocationRows = await client.select().from(allocations).where(eq(allocations.projectId, projectId));
  const progressRows = await client.select().from(progressEntries).where(eq(progressEntries.projectId, projectId)).orderBy(asc(progressEntries.weekIndex));
  const baselineRows = await client.select().from(baselines).where(eq(baselines.projectId, projectId)).orderBy(desc(baselines.createdAt));
  const syncRows = await client.select().from(syncEvents).where(eq(syncEvents.projectId, projectId)).orderBy(desc(syncEvents.createdAt)).limit(30);
  const documentRows = await client.select().from(documents).where(eq(documents.projectId, projectId)).orderBy(asc(documents.book), asc(documents.orderNo));

  const analysisIds = new Set(analysisRows.map((a) => a.id));
  return {
    project,
    elements: elementRows,
    items: itemRows,
    contributions: contributionRows,
    resources: resourceRows,
    analyses: analysisRows,
    components: componentRows.filter((c) => analysisIds.has(c.analysisId)),
    activities: activityRows,
    allocations: allocationRows,
    progress: progressRows,
    baselines: baselineRows,
    syncEvents: syncRows,
    documents: documentRows,
  };
}

export async function getProjectResult(projectId: number) {
  const bundle = await getBundle(projectId);
  if (!bundle) return null;
  return { bundle, result: computeBundle(bundle) };
}

export async function listProjectSummaries() {
  const rows = await db.select().from(projects).orderBy(desc(projects.updatedAt));
  return Promise.all(
    rows.map(async (project) => {
      const loaded = await getProjectResult(project.id);
      if (!loaded) return { project, total: 0, items: 0, issues: 0, blocking: 0, lastSyncAt: null };
      const blocking = loaded.result.issues.filter((i) => i.severity === "blokir").length;
      return {
        project,
        total: loaded.result.rab.total,
        items: loaded.result.items.length,
        issues: loaded.result.issues.length,
        blocking,
        lastSyncAt: project.lastSyncAt,
        progressPct: loaded.result.schedule.weeks.find((w) => w.reported)
          ? loaded.result.schedule.weeks.filter((w) => w.reported).pop()?.actualCum ?? 0
          : 0,
      };
    }),
  );
}
