import { uuid, text, timestamp, numeric, integer, boolean, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkItems } from "./items";

// ── Light machine & tool refs (full lifecycle deferred to qk-machines, Phase 12) ─
export const qkMachinesRef = learnity.table("qk_machines_ref", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  location: text("location"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_machines_ref_tenant_code_unique").on(t.tenantId, t.code),
]);

export const qkTools = learnity.table("qk_tools", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_tools_tenant_code_unique").on(t.tenantId, t.code),
]);

// ── Processes (routing) ──────────────────────────────────────────────────────
export const qkProcesses = learnity.table("qk_processes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_processes_tenant_code_unique").on(t.tenantId, t.code),
]);

export const qkProcessSteps = learnity.table("qk_process_steps", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  processId: uuid("process_id").notNull().references(() => qkProcesses.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull().default(1),
  name: text("name").notNull(),
  description: text("description"),
  machineRefId: uuid("machine_ref_id").references(() => qkMachinesRef.id),
  setupMins: integer("setup_mins").notNull().default(0),
  runMinsPerUnit: numeric("run_mins_per_unit", { precision: 10, scale: 3 }).notNull().default("0"),
  position: integer("position").notNull().default(0),
});

// ── Bill of Materials (versioned, process-linked) ─────────────────────────────
export const qkBomStatusEnum = learnity.enum("qk_bom_status", [
  "draft",
  "published",
  "archived",
]);

export const qkBoms = learnity.table("qk_boms", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  bomNo: text("bom_no").notNull(),
  version: integer("version").notNull().default(1),
  // Finished / WIP good this BoM produces.
  itemId: uuid("item_id").notNull().references(() => qkItems.id),
  // Optional routing linkage ("process-linked BoM").
  processId: uuid("process_id").references(() => qkProcesses.id, { onDelete: "set null" }),
  status: qkBomStatusEnum("status").notNull().default("draft"),
  outputQty: numeric("output_qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_boms_tenant_no_ver_unique").on(t.tenantId, t.bomNo, t.version),
]);

export const qkBomComponents = learnity.table("qk_bom_components", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  bomId: uuid("bom_id").notNull().references(() => qkBoms.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").notNull().references(() => qkItems.id),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  scrapPct: numeric("scrap_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  uom: text("uom"),
  position: integer("position").notNull().default(0),
});

