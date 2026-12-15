import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  numeric,
  timestamp,
  jsonb,
  date,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Skema basis data Titik Rancang Estimator.
 * Uang disimpan sebagai numeric(20,2), volume numeric(18,4),
 * koefisien numeric(18,6) dan dihitung di mesin kalkulasi berversi.
 */

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  owner: text("owner").notNull().default(""),
  consultant: text("consultant").notNull().default(""),
  location: text("location").notNull().default(""),
  pricePeriod: text("price_period").notNull().default(""),
  profile: text("profile").notNull().default("swasta"),
  packageProfile: text("package_profile").notNull().default("internal"),
  templateName: text("template_name").notNull().default("Netral Profesional"),
  dataStatus: text("data_status").notNull().default("simulasi"),
  startDate: date("start_date", { mode: "string" }).notNull(),
  workDays: text("work_days").notNull().default("1,2,3,4,5,6"),
  revNo: integer("rev_no").notNull().default(1),
  overheadPct: numeric("overhead_pct", { precision: 9, scale: 4, mode: "number" }).notNull().default(0),
  profitPct: numeric("profit_pct", { precision: 9, scale: 4, mode: "number" }).notNull().default(0),
  smkkPct: numeric("smkk_pct", { precision: 9, scale: 4, mode: "number" }).notNull().default(0),
  taxPct: numeric("tax_pct", { precision: 9, scale: 4, mode: "number" }).notNull().default(0),
  roundingStep: integer("rounding_step").notNull().default(1),
  modelName: text("model_name").notNull().default(""),
  modelPath: text("model_path").notNull().default(""),
  modelSavedAt: timestamp("model_saved_at", { withTimezone: true }),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  syncMode: text("sync_mode").notNull().default("otomatis"),
  scopeNote: text("scope_note").notNull().default("Seluruh model, level Lantai 1"),
  assumptions: text("assumptions").notNull().default(""),
  exclusions: text("exclusions").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const elements = pgTable("elements", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  uniqueId: text("unique_id").notNull(),
  category: text("category").notNull(),
  family: text("family").notNull().default(""),
  typeName: text("type_name").notNull().default(""),
  level: text("level").notNull().default(""),
  locationLabel: text("location_label").notNull().default(""),
  discipline: text("discipline").notNull().default("Arsitektur"),
  workset: text("workset").notNull().default("Arsitektur"),
  linkName: text("link_name").notNull().default("Model Utama (host)"),
  length: numeric("length", { precision: 18, scale: 4, mode: "number" }),
  height: numeric("height", { precision: 18, scale: 4, mode: "number" }),
  grossArea: numeric("gross_area", { precision: 18, scale: 4, mode: "number" }),
  openingArea: numeric("opening_area", { precision: 18, scale: 4, mode: "number" }),
  netArea: numeric("net_area", { precision: 18, scale: 4, mode: "number" }),
  material: text("material").notNull().default(""),
  excluded: boolean("excluded").notNull().default(false),
  isLoaded: boolean("is_loaded").notNull().default(true),
  lastReadAt: timestamp("last_read_at", { withTimezone: true }).defaultNow().notNull(),
});

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  code: text("code").notNull(),
  groupCode: text("group_code").notNull().default("1"),
  groupName: text("group_name").notNull().default("Pekerjaan Persiapan"),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  location: text("location").notNull().default(""),
  mode: text("mode").notNull().default("revit"), // revit | manual | gabungan | ganti
  method: text("method").notNull().default("luas_net"),
  analysisId: integer("analysis_id"),
  overrideVolume: numeric("override_volume", { precision: 18, scale: 4, mode: "number" }),
  overrideReason: text("override_reason").notNull().default(""),
  overrideBy: text("override_by").notNull().default(""),
  overrideAt: timestamp("override_at", { withTimezone: true }),
  manualOnly: boolean("manual_only").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes").notNull().default(""),
});

export const contributions = pgTable("contributions", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  itemId: integer("item_id").notNull(),
  elementId: integer("element_id"),
  kind: text("kind").notNull(), // revit | manual_add | manual_deduct
  method: text("method").notNull().default("luas_net"),
  quantity: numeric("quantity", { precision: 18, scale: 4, mode: "number" }).notNull(),
  unit: text("unit").notNull(),
  partLabel: text("part_label").notNull().default(""),
  locationLabel: text("location_label").notNull().default(""),
  formula: text("formula").notNull().default(""),
  note: text("note").notNull().default(""),
  evidence: text("evidence").notNull().default(""),
  actor: text("actor").notNull().default("Estimator"),
  active: boolean("active").notNull().default(true),
  stale: boolean("stale").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const resources = pgTable("resources", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  kind: text("kind").notNull(), // tenaga | bahan | alat
  code: text("code").notNull(),
  name: text("name").notNull(),
  spec: text("spec").notNull().default(""),
  unit: text("unit").notNull(),
  price: numeric("price", { precision: 20, scale: 2, mode: "number" }).notNull(),
  location: text("location").notNull().default(""),
  validFrom: date("valid_from", { mode: "string" }).notNull(),
  supplier: text("supplier").notNull().default(""),
  source: text("source").notNull().default(""),
  includesTax: boolean("includes_tax").notNull().default(false),
  transportCost: numeric("transport_cost", { precision: 20, scale: 2, mode: "number" }).notNull().default(0),
  status: text("status").notNull().default("belum-terverifikasi"),
});

export const analyses = pgTable("analyses", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  sourceRef: text("source_ref").notNull().default(""),
  edition: text("edition").notNull().default(""),
  directPrice: numeric("direct_price", { precision: 20, scale: 2, mode: "number" }),
  directReason: text("direct_reason").notNull().default(""),
  note: text("note").notNull().default(""),
});

export const analysisComponents = pgTable("analysis_components", {
  id: serial("id").primaryKey(),
  analysisId: integer("analysis_id").notNull(),
  resourceId: integer("resource_id"),
  kind: text("kind").notNull(), // tenaga | bahan | alat | komponen_lain
  label: text("label").notNull().default(""),
  unit: text("unit").notNull(),
  coefficient: numeric("coefficient", { precision: 18, scale: 6, mode: "number" }).notNull(),
  unitPrice: numeric("unit_price", { precision: 20, scale: 2, mode: "number" }),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  durationDays: integer("duration_days").notNull().default(1),
  predecessor: text("predecessor").notNull().default(""),
  relation: text("relation").notNull().default("FS"),
  lagDays: integer("lag_days").notNull().default(0),
  milestone: boolean("milestone").notNull().default(false),
  calendar: text("calendar").notNull().default("6 hari kerja"),
  notes: text("notes").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const allocations = pgTable("allocations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  activityId: integer("activity_id").notNull(),
  itemId: integer("item_id").notNull(),
  valueFraction: numeric("value_fraction", { precision: 9, scale: 6, mode: "number" }).notNull().default(1),
  plannedVolume: numeric("planned_volume", { precision: 18, scale: 4, mode: "number" }),
  pattern: text("pattern").notNull().default("rata"),
  note: text("note").notNull().default(""),
});

export const baselines = pgTable("baselines", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  label: text("label").notNull(),
  revNo: integer("rev_no").notNull().default(1),
  totalValue: numeric("total_value", { precision: 20, scale: 2, mode: "number" }).notNull(),
  rabTotal: numeric("rab_total", { precision: 20, scale: 2, mode: "number" }).notNull(),
  approvedBy: text("approved_by").notNull().default(""),
  note: text("note").notNull().default(""),
  active: boolean("active").notNull().default(true),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const progressEntries = pgTable("progress_entries", {
  baselineId: integer("baseline_id"),
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  itemId: integer("item_id").notNull(),
  weekIndex: integer("week_index").notNull(),
  measuredAt: date("measured_at", { mode: "string" }).notNull(),
  volume: numeric("volume", { precision: 18, scale: 4, mode: "number" }).notNull(),
  isCumulative: boolean("is_cumulative").notNull().default(false),
  status: text("status").notNull().default("disetujui"),
  evidence: text("evidence").notNull().default(""),
  inspector: text("inspector").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const syncEvents = pgTable("sync_events", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  kind: text("kind").notNull(),
  detail: text("detail").notNull(),
  beforeValue: text("before_value").notNull().default(""),
  afterValue: text("after_value").notNull().default(""),
  actor: text("actor").notNull().default("Sistem"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const revisions = pgTable("revisions", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  revNo: integer("rev_no").notNull(),
  label: text("label").notNull(),
  kind: text("kind").notNull().default("kerja"),
  note: text("note").notNull().default(""),
  snapshot: jsonb("snapshot"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  book: integer("book").notNull(),
  orderNo: integer("order_no").notNull(),
  code: text("code").notNull(),
  title: text("title").notNull(),
  kind: text("kind").notNull().default("otomatis"),
  status: text("status").notNull().default("siap"),
  preparedBy: text("prepared_by").notNull().default(""),
  checkedBy: text("checked_by").notNull().default(""),
  revision: text("revision").notNull().default("Rev.1"),
  note: text("note").notNull().default(""),
});

export const publications = pgTable("publications", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  label: text("label").notNull(),
  packageProfile: text("package_profile").notNull(),
  status: text("status").notNull(),
  docCodes: jsonb("doc_codes").notNull(),
  validation: jsonb("validation").notNull(),
  files: jsonb("files").notNull(),
  baselineId: integer("baseline_id"),
  createdBy: text("created_by").notNull().default("Estimator"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projectLocks = pgTable(
  "project_locks",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    sessionId: text("session_id").notNull(),
    acquiredAt: timestamp("acquired_at", { withTimezone: true }).defaultNow().notNull(),
    heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("project_locks_project_unique").on(table.projectId)],
);

export type Project = typeof projects.$inferSelect;
export type ElementRow = typeof elements.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
export type ContributionRow = typeof contributions.$inferSelect;
export type ResourceRow = typeof resources.$inferSelect;
export type AnalysisRow = typeof analyses.$inferSelect;
export type AnalysisComponentRow = typeof analysisComponents.$inferSelect;
export type ActivityRow = typeof activities.$inferSelect;
export type AllocationRow = typeof allocations.$inferSelect;
export type BaselineRow = typeof baselines.$inferSelect;
export type ProgressRow = typeof progressEntries.$inferSelect;
export type SyncEventRow = typeof syncEvents.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type PublicationRow = typeof publications.$inferSelect;
export type RevisionRow = typeof revisions.$inferSelect;
