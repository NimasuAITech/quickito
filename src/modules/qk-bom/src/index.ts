import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkBoms,
  qkBomComponents,
  qkProcesses,
  qkProcessSteps,
  qkMachinesRef,
  qkTools,
  qkItems,
} from "@nimasu/qk-db";
import { and, eq, desc, asc, like as likeOp, sql } from "drizzle-orm";

export const qkBomManifest: ModuleManifest = {
  id: "qk-bom",
  name: "Quickito: BoM & Process",
  version: "1.0.0",
  category: "vertical",
  dependsOn: [],
  navItems: [
    { id: "bom", label: "BoM", href: "/dashboard/bom", icon: "layers", requiredRole: "production_manager" },
    { id: "processes", label: "Processes", href: "/dashboard/bom/processes", icon: "workflow", requiredRole: "production_manager" },
    { id: "resources", label: "Machines & Tools", href: "/dashboard/bom/resources", icon: "wrench", requiredRole: "production_manager" },
  ],
  settingsTabs: [],
  webhookEvents: ["qk.bom.created", "qk.bom.published", "qk.process.created"],
  dbTables: ["qk_boms", "qk_bom_components", "qk_processes", "qk_process_steps", "qk_machines_ref", "qk_tools"],
};

// ── Helpers ───────────────────────────────────────────────────────────────────
type AnyTx = { select: (...args: any[]) => any };

function toNumeric(v: string | number | null | undefined, fallback = "0"): string {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : fallback;
}

// Per-tenant, per-year sequence BOM-YYYY-NNN. The (tenantId, bomNo, version)
// unique constraint is the real race backstop.
export async function nextBomNo(tx: AnyTx, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `BOM-${year}-`;
  const rows = await tx
    .select({ no: qkBoms.bomNo })
    .from(qkBoms)
    .where(and(eq(qkBoms.tenantId, tenantId), likeOp(qkBoms.bomNo, `${prefix}%`)))
    .orderBy(desc(qkBoms.bomNo))
    .limit(1);
  const last = rows[0]?.no as string | undefined;
  const seq = last ? Number(last.split("-")[2]) : 0;
  const next = (Number.isFinite(seq) ? seq : 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

// ── Options (form pickers) ────────────────────────────────────────────────────
export interface ItemOption { id: string; code: string; name: string; type: string; standardCost: string | null; uom: string | null; }

export async function listFinishedGoodOptions(tenantId: string): Promise<ItemOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkItems.id, code: qkItems.code, name: qkItems.name, type: qkItems.type, standardCost: qkItems.standardCost, uom: sql<string | null>`null` })
      .from(qkItems)
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true)))
      .orderBy(asc(qkItems.name));
  });
}

export const listComponentItemOptions = listFinishedGoodOptions;

export interface ProcessOption { id: string; code: string; name: string; }
export async function listProcessOptions(tenantId: string): Promise<ProcessOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkProcesses.id, code: qkProcesses.code, name: qkProcesses.name })
      .from(qkProcesses)
      .where(eq(qkProcesses.tenantId, tenantId))
      .orderBy(asc(qkProcesses.code));
  });
}

export interface MachineOption { id: string; code: string; name: string; }
export async function listMachineOptions(tenantId: string): Promise<MachineOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkMachinesRef.id, code: qkMachinesRef.code, name: qkMachinesRef.name })
      .from(qkMachinesRef)
      .where(and(eq(qkMachinesRef.tenantId, tenantId), eq(qkMachinesRef.active, true)))
      .orderBy(asc(qkMachinesRef.code));
  });
}

// ── Cost roll-up ────────────────────────────────────────────────────────────
export interface ComponentCostRow {
  itemId: string;
  itemCode: string;
  itemName: string;
  qty: string;
  scrapPct: string;
  uom: string | null;
  standardCost: string | null;
  lineCost: number; // qty × (1 + scrap%) × standardCost
}

// Effective qty inflates by scrap %; line cost multiplies by the item's standard cost.
export function computeLineCost(qty: string | number, scrapPct: string | number, standardCost: string | number | null): number {
  const q = Number(qty) || 0;
  const scrap = Number(scrapPct) || 0;
  const cost = standardCost != null ? Number(standardCost) || 0 : 0;
  return q * (1 + scrap / 100) * cost;
}

// ── Queries ───────────────────────────────────────────────────────────────────
export interface BomRow {
  id: string;
  bomNo: string;
  version: number;
  status: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  processName: string | null;
  outputQty: string;
  componentCount: number;
  updatedAt: Date | string;
}

export async function listBoms(tenantId: string): Promise<BomRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkBoms.id,
        bomNo: qkBoms.bomNo,
        version: qkBoms.version,
        status: qkBoms.status,
        itemId: qkBoms.itemId,
        itemCode: qkItems.code,
        itemName: qkItems.name,
        processName: qkProcesses.name,
        outputQty: qkBoms.outputQty,
        updatedAt: qkBoms.updatedAt,
        componentCount: sql<number>`(select count(*) from ${qkBomComponents} where ${qkBomComponents.bomId} = ${qkBoms.id})`,
      })
      .from(qkBoms)
      .innerJoin(qkItems, eq(qkItems.id, qkBoms.itemId))
      .leftJoin(qkProcesses, eq(qkProcesses.id, qkBoms.processId))
      .where(eq(qkBoms.tenantId, tenantId))
      .orderBy(desc(qkBoms.updatedAt));
    return rows.map((r: any) => ({ ...r, componentCount: Number(r.componentCount) }));
  });
}

export interface BomDetail {
  id: string;
  bomNo: string;
  version: number;
  status: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  itemStandardCost: string | null;
  processId: string | null;
  processName: string | null;
  outputQty: string;
  uom: string | null;
  notes: string | null;
  components: ComponentCostRow[];
  totalCost: number;
  unitCost: number; // totalCost / outputQty
}

export async function getBom(tenantId: string, bomId: string): Promise<BomDetail | null> {
  return withTenant(tenantId, async (tx) => {
    const header = await tx
      .select({
        id: qkBoms.id,
        bomNo: qkBoms.bomNo,
        version: qkBoms.version,
        status: qkBoms.status,
        itemId: qkBoms.itemId,
        itemCode: qkItems.code,
        itemName: qkItems.name,
        itemStandardCost: qkItems.standardCost,
        processId: qkBoms.processId,
        processName: qkProcesses.name,
        outputQty: qkBoms.outputQty,
        uom: qkBoms.uom,
        notes: qkBoms.notes,
      })
      .from(qkBoms)
      .innerJoin(qkItems, eq(qkItems.id, qkBoms.itemId))
      .leftJoin(qkProcesses, eq(qkProcesses.id, qkBoms.processId))
      .where(and(eq(qkBoms.tenantId, tenantId), eq(qkBoms.id, bomId)))
      .limit(1);
    const h = header[0];
    if (!h) return null;

    const comps = await tx
      .select({
        itemId: qkBomComponents.itemId,
        itemCode: qkItems.code,
        itemName: qkItems.name,
        qty: qkBomComponents.qty,
        scrapPct: qkBomComponents.scrapPct,
        uom: qkBomComponents.uom,
        standardCost: qkItems.standardCost,
        position: qkBomComponents.position,
      })
      .from(qkBomComponents)
      .innerJoin(qkItems, eq(qkItems.id, qkBomComponents.itemId))
      .where(and(eq(qkBomComponents.tenantId, tenantId), eq(qkBomComponents.bomId, bomId)))
      .orderBy(asc(qkBomComponents.position));

    const components: ComponentCostRow[] = comps.map((c: any) => ({
      itemId: c.itemId,
      itemCode: c.itemCode,
      itemName: c.itemName,
      qty: c.qty,
      scrapPct: c.scrapPct,
      uom: c.uom,
      standardCost: c.standardCost,
      lineCost: Math.round(computeLineCost(c.qty, c.scrapPct, c.standardCost) * 100) / 100,
    }));
    const totalCost = Math.round(components.reduce((s, c) => s + c.lineCost, 0) * 100) / 100;
    const out = Number(h.outputQty) || 1;
    return {
      ...h,
      components,
      totalCost,
      unitCost: Math.round((totalCost / out) * 100) / 100,
    };
  });
}

export interface ProcessRow { id: string; code: string; name: string; description: string | null; stepCount: number; }
export async function listProcesses(tenantId: string): Promise<ProcessRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkProcesses.id,
        code: qkProcesses.code,
        name: qkProcesses.name,
        description: qkProcesses.description,
        stepCount: sql<number>`(select count(*) from ${qkProcessSteps} where ${qkProcessSteps.processId} = ${qkProcesses.id})`,
      })
      .from(qkProcesses)
      .where(eq(qkProcesses.tenantId, tenantId))
      .orderBy(asc(qkProcesses.code));
    return rows.map((r: any) => ({ ...r, stepCount: Number(r.stepCount) }));
  });
}

export interface StepRow {
  id: string;
  seq: number;
  name: string;
  description: string | null;
  machineRefId: string | null;
  machineName: string | null;
  setupMins: number;
  runMinsPerUnit: string;
}
export interface ProcessDetail { id: string; code: string; name: string; description: string | null; steps: StepRow[]; }

export async function getProcess(tenantId: string, processId: string): Promise<ProcessDetail | null> {
  return withTenant(tenantId, async (tx) => {
    const p = await tx.query.qkProcesses.findFirst({
      where: and(eq(qkProcesses.tenantId, tenantId), eq(qkProcesses.id, processId)),
    });
    if (!p) return null;
    const steps = await tx
      .select({
        id: qkProcessSteps.id,
        seq: qkProcessSteps.seq,
        name: qkProcessSteps.name,
        description: qkProcessSteps.description,
        machineRefId: qkProcessSteps.machineRefId,
        machineName: qkMachinesRef.name,
        setupMins: qkProcessSteps.setupMins,
        runMinsPerUnit: qkProcessSteps.runMinsPerUnit,
      })
      .from(qkProcessSteps)
      .leftJoin(qkMachinesRef, eq(qkMachinesRef.id, qkProcessSteps.machineRefId))
      .where(and(eq(qkProcessSteps.tenantId, tenantId), eq(qkProcessSteps.processId, processId)))
      .orderBy(asc(qkProcessSteps.position));
    return { id: p.id, code: p.code, name: p.name, description: p.description, steps };
  });
}

export interface MachineRow { id: string; code: string; name: string; location: string | null; active: boolean; }
export async function listMachines(tenantId: string): Promise<MachineRow[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkMachinesRef.id, code: qkMachinesRef.code, name: qkMachinesRef.name, location: qkMachinesRef.location, active: qkMachinesRef.active })
      .from(qkMachinesRef)
      .where(eq(qkMachinesRef.tenantId, tenantId))
      .orderBy(asc(qkMachinesRef.code));
  });
}

export interface ToolRow { id: string; code: string; name: string; active: boolean; }
export async function listTools(tenantId: string): Promise<ToolRow[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkTools.id, code: qkTools.code, name: qkTools.name, active: qkTools.active })
      .from(qkTools)
      .where(eq(qkTools.tenantId, tenantId))
      .orderBy(asc(qkTools.code));
  });
}

// ── Mutations ─────────────────────────────────────────────────────────────────
export interface BomComponentInput { itemId: string; qty: string | number; scrapPct?: string | number; uom?: string | null; }
export interface CreateBomInput {
  itemId: string;
  processId?: string | null;
  outputQty?: string | number;
  uom?: string | null;
  notes?: string | null;
  components: BomComponentInput[];
}

async function replaceComponents(tx: any, tenantId: string, bomId: string, components: BomComponentInput[]) {
  await tx.delete(qkBomComponents).where(and(eq(qkBomComponents.tenantId, tenantId), eq(qkBomComponents.bomId, bomId)));
  if (components.length > 0) {
    await tx.insert(qkBomComponents).values(
      components.map((c, i) => ({
        tenantId,
        bomId,
        itemId: c.itemId,
        qty: toNumeric(c.qty, "1"),
        scrapPct: toNumeric(c.scrapPct, "0"),
        uom: c.uom ?? null,
        position: i,
      }))
    );
  }
}

export async function createBom(tenantId: string, createdBy: string, input: CreateBomInput) {
  if (!input.itemId) throw new Error("A finished-good item is required");
  return withTenant(tenantId, async (tx) => {
    const bomNo = await nextBomNo(tx, tenantId);
    const [row] = await tx
      .insert(qkBoms)
      .values({
        tenantId,
        bomNo,
        version: 1,
        itemId: input.itemId,
        processId: input.processId ?? null,
        status: "draft",
        outputQty: toNumeric(input.outputQty, "1"),
        uom: input.uom ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!row) throw new Error("Failed to create BoM");
    await replaceComponents(tx, tenantId, row.id, input.components ?? []);
    return row;
  });
}

export interface UpdateBomInput {
  processId?: string | null;
  outputQty?: string | number;
  uom?: string | null;
  notes?: string | null;
  components?: BomComponentInput[];
}

export async function updateBom(tenantId: string, bomId: string, input: UpdateBomInput) {
  return withTenant(tenantId, async (tx) => {
    const existing = await tx.query.qkBoms.findFirst({
      where: and(eq(qkBoms.tenantId, tenantId), eq(qkBoms.id, bomId)),
    });
    if (!existing) throw new Error("BoM not found");
    if (existing.status === "published") throw new Error("Published BoMs are immutable; create a new version");

    const [row] = await tx
      .update(qkBoms)
      .set({
        processId: input.processId === undefined ? existing.processId : input.processId,
        outputQty: input.outputQty === undefined ? existing.outputQty : toNumeric(input.outputQty, "1"),
        uom: input.uom === undefined ? existing.uom : input.uom,
        notes: input.notes === undefined ? existing.notes : input.notes,
        updatedAt: new Date(),
      })
      .where(and(eq(qkBoms.tenantId, tenantId), eq(qkBoms.id, bomId)))
      .returning();
    if (input.components) await replaceComponents(tx, tenantId, bomId, input.components);
    return row;
  });
}

export async function publishBom(tenantId: string, bomId: string) {
  return withTenant(tenantId, async (tx) => {
    const bom = await tx.query.qkBoms.findFirst({
      where: and(eq(qkBoms.tenantId, tenantId), eq(qkBoms.id, bomId)),
    });
    if (!bom) throw new Error("BoM not found");
    if (bom.status === "published") throw new Error("BoM is already published");
    const comps = await tx
      .select({ id: qkBomComponents.id })
      .from(qkBomComponents)
      .where(and(eq(qkBomComponents.tenantId, tenantId), eq(qkBomComponents.bomId, bomId)))
      .limit(1);
    if (comps.length === 0) throw new Error("Cannot publish a BoM with no components");

    const [row] = await tx
      .update(qkBoms)
      .set({ status: "published", updatedAt: new Date() })
      .where(and(eq(qkBoms.tenantId, tenantId), eq(qkBoms.id, bomId)))
      .returning();
    return row;
  });
}

export interface ProcessStepInput { name: string; description?: string | null; machineRefId?: string | null; setupMins?: number; runMinsPerUnit?: string | number; }
export interface CreateProcessInput { code: string; name: string; description?: string | null; steps?: ProcessStepInput[]; }

async function replaceSteps(tx: any, tenantId: string, processId: string, steps: ProcessStepInput[]) {
  await tx.delete(qkProcessSteps).where(and(eq(qkProcessSteps.tenantId, tenantId), eq(qkProcessSteps.processId, processId)));
  if (steps.length > 0) {
    await tx.insert(qkProcessSteps).values(
      steps.map((s, i) => ({
        tenantId,
        processId,
        seq: i + 1,
        name: s.name,
        description: s.description ?? null,
        machineRefId: s.machineRefId ?? null,
        setupMins: s.setupMins ?? 0,
        runMinsPerUnit: toNumeric(s.runMinsPerUnit, "0"),
        position: i,
      }))
    );
  }
}

export async function createProcess(tenantId: string, input: CreateProcessInput) {
  if (!input.code || !input.name) throw new Error("Process code and name are required");
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(qkProcesses)
      .values({ tenantId, code: input.code, name: input.name, description: input.description ?? null })
      .returning();
    if (!row) throw new Error("Failed to create process");
    await replaceSteps(tx, tenantId, row.id, input.steps ?? []);
    return row;
  });
}

export interface UpdateProcessInput { name?: string; description?: string | null; steps?: ProcessStepInput[]; }
export async function updateProcess(tenantId: string, processId: string, input: UpdateProcessInput) {
  return withTenant(tenantId, async (tx) => {
    const existing = await tx.query.qkProcesses.findFirst({
      where: and(eq(qkProcesses.tenantId, tenantId), eq(qkProcesses.id, processId)),
    });
    if (!existing) throw new Error("Process not found");
    const [row] = await tx
      .update(qkProcesses)
      .set({
        name: input.name ?? existing.name,
        description: input.description === undefined ? existing.description : input.description,
        updatedAt: new Date(),
      })
      .where(and(eq(qkProcesses.tenantId, tenantId), eq(qkProcesses.id, processId)))
      .returning();
    if (input.steps) await replaceSteps(tx, tenantId, processId, input.steps);
    return row;
  });
}

export interface CreateMachineInput { code: string; name: string; location?: string | null; }
export async function createMachineRef(tenantId: string, input: CreateMachineInput) {
  if (!input.code || !input.name) throw new Error("Machine code and name are required");
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(qkMachinesRef)
      .values({ tenantId, code: input.code, name: input.name, location: input.location ?? null })
      .returning();
    if (!row) throw new Error("Failed to create machine");
    return row;
  });
}

export interface CreateToolInput { code: string; name: string; }
export async function createTool(tenantId: string, input: CreateToolInput) {
  if (!input.code || !input.name) throw new Error("Tool code and name are required");
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(qkTools)
      .values({ tenantId, code: input.code, name: input.name })
      .returning();
    if (!row) throw new Error("Failed to create tool");
    return row;
  });
}

// ── Embedded analytics ──────────────────────────────────────────────────────
export interface QkBomMetrics {
  totalBoms: number;
  publishedBoms: number;
  draftBoms: number;
  avgComponentCount: number;
  publishedRolledCost: number;
}

export async function getBomMetrics(tenantId: string): Promise<QkBomMetrics> {
  return withTenant(tenantId, async (tx) => {
    const boms = await tx
      .select({ id: qkBoms.id, status: qkBoms.status })
      .from(qkBoms)
      .where(eq(qkBoms.tenantId, tenantId));

    const totalBoms = boms.length;
    const publishedBoms = boms.filter((b: any) => b.status === "published").length;
    const draftBoms = boms.filter((b: any) => b.status === "draft").length;

    const compAgg = await tx
      .select({
        bomId: qkBomComponents.bomId,
        qty: qkBomComponents.qty,
        scrapPct: qkBomComponents.scrapPct,
        standardCost: qkItems.standardCost,
        status: qkBoms.status,
      })
      .from(qkBomComponents)
      .innerJoin(qkItems, eq(qkItems.id, qkBomComponents.itemId))
      .innerJoin(qkBoms, eq(qkBoms.id, qkBomComponents.bomId))
      .where(eq(qkBomComponents.tenantId, tenantId));

    const perBom = new Map<string, number>();
    let publishedRolledCost = 0;
    for (const c of compAgg as any[]) {
      perBom.set(c.bomId, (perBom.get(c.bomId) ?? 0) + 1);
      if (c.status === "published") {
        publishedRolledCost += computeLineCost(c.qty, c.scrapPct, c.standardCost);
      }
    }
    const avgComponentCount = totalBoms > 0
      ? Math.round((Array.from(perBom.values()).reduce((a, b) => a + b, 0) / totalBoms) * 10) / 10
      : 0;

    return {
      totalBoms,
      publishedBoms,
      draftBoms,
      avgComponentCount,
      publishedRolledCost: Math.round(publishedRolledCost * 100) / 100,
    };
  });
}

