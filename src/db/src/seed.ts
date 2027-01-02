import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@nimasu/config";
import * as schema from "./schema.generate";
import { eq, ne, and, sql, asc } from "drizzle-orm";
import { randomBytes, scrypt } from "node:crypto";

// Quickito (manufacturing) seed. Runs against the quickito schema — invoke with
// VERTICAL_SCHEMA=quickito so the shared drizzle schema object resolves there.
// Independent of the education seed (self-contained verticals, no shared data).

async function hashDemoPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (err, derivedKey) => (err ? reject(err) : resolve(derivedKey))
    );
  });
  return `${salt}:${key.toString("hex")}`;
}

const client = postgres(env.DATABASE_DIRECT_URL ?? env.DATABASE_URL, { max: 1 });
const db = drizzle(client, { schema });

const DEMO_TENANT_SLUG = "quickito-demo";
const DEMO_TENANT_NAME = "Acme Manufacturing";
const DEMO_PASSWORD = "Demo@1234";

const DEMO_USERS = [
  { email: "owner@acme.mfg",    name: "Sparky",        role: "owner"  as const, qkRole: "factory_admin"      as const },
  { email: "admin@acme.mfg",    name: "Ravi",          role: "admin"  as const, qkRole: "factory_admin"      as const },
  { email: "sales@acme.mfg",    name: "Sara Sales",    role: "member" as const, qkRole: "sales"              as const },
  { email: "store@acme.mfg",    name: "Kiran Store",   role: "member" as const, qkRole: "store_keeper"       as const },
  { email: "prod@acme.mfg",     name: "Priya Prod",    role: "member" as const, qkRole: "production_manager" as const },
];

// Active modules per tenant (synced with Platform Billing & Subscriptions):
// - SGK Enterprises (sgk-solars): all 16 modules ($39.00 = ₹3,276.00/mo)
// - Acme Manufacturing (quickito-demo): 10 modules ($24.00 = ₹2,016.00/mo)
// - Beta Precision Works (quickito-trial): 7 modules ($16.50 = ₹1,386.00/mo)
const CORE_MODULE_IDS = [
  "branding",
  "landing-page",
  "file-service",
  "qk-sales",
  "support",
  "qk-enquiry",
  "feature-flags",
  "notifications",
  "qk-inventory",
  "qk-billing",
];
const TRIAL_MODULE_IDS = [
  "branding",
  "landing-page",
  "file-service",
  "qk-sales",
  "qk-enquiry",
  "notifications",
  "qk-billing",
];

async function main() {
  console.log("Seeding Quickito (manufacturing) data...");

  // ── Feature flags ─────────────────────────────────────────────────────────
  const flags = [
    { flag: "has_timelines", description: "Quickito: Enable Timeline view across modules", defaultValue: false },
  ];
  await db.delete(schema.featureFlagDefinitions).where(ne(schema.featureFlagDefinitions.flag, "has_timelines"));
  await db.insert(schema.featureFlagDefinitions).values(flags).onConflictDoNothing();
  console.log("✓ Feature flags");

  // ── Plans (idempotent upsert, renaming legacy "MFG *" names) ──────────────
  const planSpecs = [
    {
      name: "Starter",
      legacyName: "MFG Starter",
      billingModel: "flat" as const,
      priceMonthly: "499.00",
      features: { "qk:enquiry": true, "qk:sales": true, "qk:inventory": true, "qk:bom": false, "qk:analytics": false },
    },
    {
      name: "Growth",
      legacyName: "MFG Growth",
      billingModel: "flat" as const,
      priceMonthly: "1049.00",
      features: { "qk:enquiry": true, "qk:sales": true, "qk:inventory": true, "qk:bom": true, "qk:purchase": true, "qk:billing": true, "qk:compliance": true, "qk:analytics": true },
    },
    {
      name: "Customize",
      legacyName: "MFG Customize",
      billingModel: "flat" as const,
      priceMonthly: "2999.00",
      features: { "qk:enquiry": true, "qk:sales": true, "qk:inventory": true, "qk:bom": true, "qk:purchase": true, "qk:billing": true, "qk:compliance": true, "qk:analytics": true, "ai-gateway": true, byokAi: true },
    },
  ];
  const planIdByName = new Map<string, string>();
  for (const { legacyName, ...spec } of planSpecs) {
    const existingNew = await db.query.plans.findMany({ where: eq(schema.plans.name, spec.name) });
    const existingLegacy = await db.query.plans.findMany({ where: eq(schema.plans.name, legacyName) });
    const existing = [...existingNew, ...existingLegacy];
    if (existing.length > 0) {
      const keep = existing[0]!;
      await db.update(schema.plans).set(spec).where(eq(schema.plans.id, keep.id));
      planIdByName.set(spec.name, keep.id);
      for (const dup of existing.slice(1)) {
        await db.delete(schema.plans).where(eq(schema.plans.id, dup.id)).catch(() => {});
      }
    } else {
      const [created] = await db.insert(schema.plans).values(spec).returning();
      if (created) planIdByName.set(spec.name, created.id);
    }
  }
  console.log("✓ Plans (Starter ₹499, Growth ₹1049, Customize ₹2999)");

  // ── Module registry (per-module USD pricing) ────────────────────────────────
  const coreModules = [
    { moduleId: "branding",      manifest: { id: "branding",      name: "Branding",      version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 2, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "landing-page",  manifest: { id: "landing-page",  name: "Landing Page",  version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 3, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "audit",         manifest: { id: "audit",         name: "Audit Logs",    version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 2, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "feature-flags", manifest: { id: "feature-flags", name: "Feature Flags", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "file-service",  manifest: { id: "file-service",  name: "File Service",  version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 2, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "payments",      manifest: { id: "payments",      name: "Payments",      version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "notifications", manifest: { id: "notifications", name: "Notifications", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 2, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "ai-gateway",    manifest: { id: "ai-gateway",    name: "AI Gateway",    version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 5, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "support",       manifest: { id: "support",       name: "Support & Helpdesk", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 5, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "qk-enquiry",    manifest: { id: "qk-enquiry",    name: "Quickito: Enquiry & Quotation", version: "1.0.0", category: "vertical", navItems: [
      { id: "enquiries", label: "Enquiries", href: "/dashboard/enquiries", icon: "clipboard", requiredRole: "sales" },
      { id: "quotations", label: "Quotations", href: "/dashboard/quotations", icon: "file", requiredRole: "sales" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-inventory",  manifest: { id: "qk-inventory",  name: "Quickito: Inventory", version: "1.0.0", category: "vertical", navItems: [
      { id: "inventory", label: "Stock", href: "/dashboard/inventory", icon: "boxes", requiredRole: "store_keeper" },
      { id: "movements", label: "Movements", href: "/dashboard/inventory/movements", icon: "history", requiredRole: "store_keeper" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-bom",        manifest: { id: "qk-bom",        name: "Quickito: BoM & Process", version: "1.0.0", category: "vertical", navItems: [
      { id: "bom", label: "BoM", href: "/dashboard/bom", icon: "layers", requiredRole: "production_manager" },
      { id: "processes", label: "Processes", href: "/dashboard/bom/processes", icon: "workflow", requiredRole: "production_manager" },
      { id: "resources", label: "Machines & Tools", href: "/dashboard/bom/resources", icon: "wrench", requiredRole: "production_manager" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-sales",      manifest: { id: "qk-sales",      name: "Quickito: Sales Orders", version: "1.0.0", category: "vertical", navItems: [
      { id: "sales-orders", label: "Sales Orders", href: "/dashboard/sales-orders", icon: "shopping-cart", requiredRole: "sales" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-purchase",   manifest: { id: "qk-purchase",   name: "Quickito: Purchase", version: "1.0.0", category: "vertical", navItems: [
      { id: "purchase-requests", label: "Purchase Requests", href: "/dashboard/purchase/requests", icon: "clipboard-list", requiredRole: "purchase" },
      { id: "purchase-orders", label: "Purchase Orders", href: "/dashboard/purchase/orders", icon: "shopping-bag", requiredRole: "purchase" },
      { id: "approvals", label: "PO Approvals", href: "/dashboard/purchase/approvals", icon: "check-circle", requiredRole: "purchase" },
      { id: "grn", label: "Goods Receipt", href: "/dashboard/purchase/grn", icon: "package-check", requiredRole: "purchase" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-billing",    manifest: { id: "qk-billing",    name: "Quickito: Billing & Dispatch", version: "1.0.0", category: "vertical", navItems: [
      { id: "invoices",   label: "Invoices",   href: "/dashboard/billing/invoices",   icon: "file-text", requiredRole: "sales" },
      { id: "deliveries", label: "Deliveries", href: "/dashboard/billing/deliveries", icon: "truck",     requiredRole: "store_keeper" },
      { id: "dispatches", label: "Dispatches", href: "/dashboard/billing/dispatches", icon: "package",   requiredRole: "store_keeper" },
    ], pricing: { priceMonthlyUsd: 2.5, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-compliance", manifest: { id: "qk-compliance", name: "Quickito: GST / E-invoice", version: "1.0.0", category: "vertical", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
  ];
  for (const mod of coreModules) {
    const existingMod = await db.query.moduleRegistry.findFirst({
      where: eq(schema.moduleRegistry.moduleId, mod.moduleId),
    });
    if (existingMod) {
      await db
        .update(schema.moduleRegistry)
        .set({ manifest: mod.manifest as any, isCore: mod.isCore })
        .where(eq(schema.moduleRegistry.moduleId, mod.moduleId));
    } else {
      await db.insert(schema.moduleRegistry).values(mod as any);
    }
  }
  console.log("✓ Module registry");

  // ── Demo tenant ─────────────────────────────────────────────────────────────
  const growthPlanId = planIdByName.get("Growth") ?? null;
  const starterPlanId = planIdByName.get("Starter") ?? null;
  let demoTenant = await db.query.tenants.findFirst({
    where: eq(schema.tenants.slug, DEMO_TENANT_SLUG),
  });
  if (!demoTenant) {
    [demoTenant] = await db.insert(schema.tenants)
      .values({
        slug: DEMO_TENANT_SLUG,
        name: DEMO_TENANT_NAME,
        planId: growthPlanId,
        status: "active",
        metadata: { vertical: "quickito", country: "IN", currency: "INR" },
      })
      .returning();
    console.log(`✓ Demo tenant created (id: ${demoTenant!.id})`);
  } else {
    await db.update(schema.tenants)
      .set({ status: "active", name: DEMO_TENANT_NAME, planId: growthPlanId })
      .where(eq(schema.tenants.id, demoTenant.id));
    console.log("✓ Demo tenant already exists, ensured active");
  }
  const tenantId = demoTenant!.id;

  if (growthPlanId) {
    await db.insert(schema.subscriptions).values({
      tenantId,
      planId: growthPlanId,
      provider: "razorpay",
      providerSubscriptionId: `sub_${tenantId}`,
      status: "active",
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    }).onConflictDoNothing();
  }

  // ── Sync active modules on demo tenant ──────────────────────────────────────
  for (const mod of coreModules) {
    const status = CORE_MODULE_IDS.includes(mod.moduleId) ? "active" : "disabled";
    await db.insert(schema.tenantModules)
      .values({ tenantId, moduleId: mod.moduleId, status, installedBy: null })
      .onConflictDoUpdate({
        target: [schema.tenantModules.tenantId, schema.tenantModules.moduleId],
        set: { status },
      });
  }
  console.log(`✓ ${CORE_MODULE_IDS.length} platform modules active on demo tenant`);

  // ── Company / manufacturer profile (seller block for every document) ────────
  const existingProfile = await db.query.qkCompanyProfile.findFirst({
    where: eq(schema.qkCompanyProfile.tenantId, tenantId),
  });
  if (!existingProfile) {
    await db.insert(schema.qkCompanyProfile).values({
      tenantId,
      legalName: "Acme Manufacturing Pvt Ltd",
      tradeName: "Acme Mfg",
      addressLine1: "Plot 42, MIDC Industrial Area",
      addressLine2: "Phase II",
      city: "Pune",
      state: "Maharashtra",
      stateCode: "27",
      pincode: "411018",
      country: "India",
      gstin: "27ABCDE1234F1Z5",
      pan: "ABCDE1234F",
      phone: "+91 20 1234 5678",
      email: "accounts@acme.mfg",
      website: "https://acme.mfg",
      bankName: "State Bank of India",
      bankAccountNo: "00112233445566",
      bankIfsc: "SBIN0001234",
      bankBranch: "MIDC Bhosari",
      defaultTerms: schema.DEFAULT_COMPANY_TERMS,
      policies: "Warranty: 12 months against manufacturing defects.",
    }).onConflictDoNothing();
    console.log("✓ Company profile seeded");
  } else {
    console.log("✓ Company profile already exists");
  }

  // ── UoM + item + party + warehouse masters (based on shop.waaree.com) ──────
  const uomRows = [
    { tenantId, code: "PCS", name: "Pieces" },
    { tenantId, code: "NOS", name: "Numbers" },
    { tenantId, code: "KG",  name: "Kilograms" },
    { tenantId, code: "MTR", name: "Meters" },
    { tenantId, code: "SET", name: "Sets" },
    { tenantId, code: "LOT", name: "Lots" },
    { tenantId, code: "BOX", name: "Boxes" },
  ];
  await db.insert(schema.qkUom).values(uomRows).onConflictDoNothing();

  const nos = await db.query.qkUom.findFirst({
    where: and(eq(schema.qkUom.tenantId, tenantId), eq(schema.qkUom.code, "NOS")),
  });
  const setUom = await db.query.qkUom.findFirst({
    where: and(eq(schema.qkUom.tenantId, tenantId), eq(schema.qkUom.code, "SET")),
  });

  await db.insert(schema.qkItems).values([
    { tenantId, code: "FG-SOL-3KW",  name: "Waaree Radiance-Lite H 3 kW Hybrid Solar Kit",     type: "finished_good", uomId: setUom?.id ?? nos?.id ?? null, hsn: "8541", gstRate: "12.00", sellingPrice: "326999.00", standardCost: "265000.00", reorderLevel: "5.000" },
    { tenantId, code: "FG-SOL-5KW",  name: "Waaree 5 kW Hybrid Solar System Kit",               type: "finished_good", uomId: setUom?.id ?? nos?.id ?? null, hsn: "8541", gstRate: "12.00", sellingPrice: "485000.00", standardCost: "395000.00", reorderLevel: "3.000" },
    { tenantId, code: "RM-PNL-610",  name: "Waaree 610Wp DCR Bi-Facial Solar Panel",            type: "raw_material",  uomId: nos?.id ?? null,               hsn: "8541", gstRate: "12.00", standardCost: "18500.00",  reorderLevel: "25.000" },
    { tenantId, code: "RM-INV-3KW",  name: "Waaree 3kW Hybrid Solar Inverter (Dual MPPT)",      type: "raw_material",  uomId: nos?.id ?? null,               hsn: "8504", gstRate: "18.00", standardCost: "84999.00",  reorderLevel: "5.000" },
    { tenantId, code: "RM-INV-5KW",  name: "Waaree 5kW Hybrid Solar Inverter (Dual MPPT)",      type: "raw_material",  uomId: nos?.id ?? null,               hsn: "8504", gstRate: "18.00", standardCost: "99999.00",  reorderLevel: "5.000" },
    { tenantId, code: "RM-BAT-5KWH", name: "Waaree 51.2V 100Ah (5.12 kWh) LFP Battery",         type: "raw_material",  uomId: nos?.id ?? null,               hsn: "8507", gstRate: "18.00", standardCost: "72000.00",  reorderLevel: "5.000" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkParties).values([
    { tenantId, kind: "supplier", name: "Waaree Energies Ltd",         city: "Mumbai", state: "Maharashtra", stateCode: "27", gstin: "27AAACW1234F1Z5", email: "shop@waaree.com",           phone: "+91 22 6644 4444" },
    { tenantId, kind: "customer", name: "Surya Rooftop EPC Pvt Ltd",   city: "Pune",   state: "Maharashtra", stateCode: "27", gstin: "27AABCS5678G1Z9", email: "procurement@suryarooftop.in", phone: "+91 20 4000 1111" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkWarehouses).values([
    { tenantId, code: "MAIN", name: "Main Store", location: "Ground Floor", isDefault: true },
    { tenantId, code: "FG",   name: "Finished Goods", location: "Dispatch Bay" },
  ]).onConflictDoNothing();
  console.log("✓ Masters (UoM, Waaree solar items, parties, warehouses) seeded");

  // ── Inventory: movement reasons + opening stock (Phase 2) ────────────────────
  await db.insert(schema.qkMovementReasons).values([
    { tenantId, code: "OPENING",  description: "Opening stock",              movementType: "in" },
    { tenantId, code: "GRN",      description: "Goods received",             movementType: "in" },
    { tenantId, code: "ISSUE",    description: "Stock issued",               movementType: "out" },
    { tenantId, code: "COUNT",    description: "Physical count adjustment",  movementType: "adjust" },
    { tenantId, code: "SCRAP",    description: "Scrap / loss",               movementType: "adjust" },
    { tenantId, code: "TRANSFER", description: "Inter-warehouse transfer",   movementType: "transfer" },
  ]).onConflictDoNothing();

  const openingReason = await db.query.qkMovementReasons.findFirst({
    where: and(eq(schema.qkMovementReasons.tenantId, tenantId), eq(schema.qkMovementReasons.code, "OPENING")),
  });
  const mainWh = await db.query.qkWarehouses.findFirst({
    where: and(eq(schema.qkWarehouses.tenantId, tenantId), eq(schema.qkWarehouses.code, "MAIN")),
  });
  const fgWh = await db.query.qkWarehouses.findFirst({
    where: and(eq(schema.qkWarehouses.tenantId, tenantId), eq(schema.qkWarehouses.code, "FG")),
  });
  // Only seed opening balances once (ledger is append-only; the trigger maintains balances).
  const existingLedger = await db.query.qkStockLedger.findFirst({
    where: eq(schema.qkStockLedger.tenantId, tenantId),
  });
  if (!existingLedger && openingReason && mainWh && fgWh) {
    const seededItems = await db.query.qkItems.findMany({
      where: eq(schema.qkItems.tenantId, tenantId),
    });
    const byCode = Object.fromEntries(seededItems.map((it) => [it.code, it.id]));
    const opening: { code: string; warehouseId: string; qty: string }[] = [
      { code: "FG-SOL-3KW",  warehouseId: fgWh.id,   qty: "12.000" },
      { code: "FG-SOL-5KW",  warehouseId: fgWh.id,   qty: "8.000" },
      { code: "RM-PNL-610",  warehouseId: mainWh.id, qty: "100.000" },
      { code: "RM-INV-3KW",  warehouseId: mainWh.id, qty: "15.000" },
      { code: "RM-INV-5KW",  warehouseId: mainWh.id, qty: "10.000" },
      { code: "RM-BAT-5KWH", warehouseId: mainWh.id, qty: "18.000" },
    ];
    for (const o of opening) {
      const itemId = byCode[o.code];
      if (!itemId) continue;
      await db.insert(schema.qkStockLedger).values({
        tenantId, warehouseId: o.warehouseId, itemId,
        movementType: "in", reasonId: openingReason.id,
        quantityChange: o.qty, referenceType: "opening", note: "Opening solar stock",
      });
    }
    console.log("✓ Opening stock seeded (balances maintained by trigger)");
  } else {
    console.log("✓ Opening stock already present (skipped)");
  }

  // ── Demo users + memberships + qk role assignments ──────────────────────────
  const hashedPassword = await hashDemoPassword(DEMO_PASSWORD);
  for (const u of DEMO_USERS) {
    let user = await db.query.users.findFirst({ where: eq(schema.users.email, u.email) });
    if (!user) {
      [user] = await db.insert(schema.users)
        .values({ id: crypto.randomUUID(), email: u.email, name: u.name, emailVerified: true })
        .returning();
    } else if (user.name !== u.name) {
      await db.update(schema.users).set({ name: u.name }).where(eq(schema.users.id, user.id));
    }
    const userId = user!.id;

    const existingAccount = await db.query.accounts.findFirst({
      where: and(eq(schema.accounts.userId, userId), eq(schema.accounts.providerId, "credential")),
    });
    if (!existingAccount) {
      await db.insert(schema.accounts).values({
        id: crypto.randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        issuer: "local:credential",
        password: hashedPassword,
      }).onConflictDoNothing();
    }

    await db.insert(schema.memberships)
      .values({ tenantId, userId, role: u.role })
      .onConflictDoUpdate({
        target: [schema.memberships.tenantId, schema.memberships.userId],
        set: { role: u.role },
      });

    await db.insert(schema.qkRoleAssignments)
      .values({ tenantId, userId, qkRole: u.qkRole, grantedBy: userId })
      .onConflictDoNothing();
  }
  console.log("✓ Demo users ready");

  // ── Sample enquiries + quotations (2 each, Phase 1) ─────────────────────────
  const customer = await db.query.qkParties.findFirst({
    where: and(eq(schema.qkParties.tenantId, tenantId), eq(schema.qkParties.kind, "customer")),
  });
  const fg3kw = await db.query.qkItems.findFirst({
    where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "FG-SOL-3KW")),
  });
  const fg5kw = await db.query.qkItems.findFirst({
    where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "FG-SOL-5KW")),
  });
  const salesUser = await db.query.users.findFirst({ where: eq(schema.users.email, "sales@acme.mfg") });

  const existingEnquiry = await db.query.qkEnquiries.findFirst({
    where: and(eq(schema.qkEnquiries.tenantId, tenantId), eq(schema.qkEnquiries.enquiryNo, "ENQ-2026-001")),
  });
  if (!existingEnquiry && customer) {
    const [enq1] = await db.insert(schema.qkEnquiries).values({
      tenantId,
      enquiryNo: "ENQ-2026-001",
      partyId: customer.id,
      contactName: "Vikram Kulkarni",
      meta: { phone: "+91 98220 11223", owner: "Vikram Kulkarni" },
      subject: "5 Sets · Waaree Radiance-Lite H 3 kW Hybrid Solar Kit",
      details: "Residential rooftop hybrid kit requirement with 51.2V LFP battery.",
      status: "quoted",
      source: "email",
      expectedValue: "1634995.00",
      nextFollowUpAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      ...(salesUser ? { createdBy: salesUser.id } : {}),
    }).returning();

    const [enq2] = await db.insert(schema.qkEnquiries).values({
      tenantId,
      enquiryNo: "ENQ-2026-002",
      partyId: customer.id,
      contactName: "Vikram Kulkarni",
      meta: { phone: "+91 98220 11223", owner: "Vikram Kulkarni" },
      subject: "2 Sets · Waaree 5 kW Hybrid Solar System Kit",
      details: "Commercial 5 kW hybrid backup system with dual MPPT inverter.",
      status: "in_progress",
      source: "phone",
      expectedValue: "970000.00",
      nextFollowUpAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      ...(salesUser ? { createdBy: salesUser.id } : {}),
    }).returning();

    if (enq1 && fg3kw) {
      await db.insert(schema.qkEnquiryItems).values({
        tenantId, enquiryId: enq1.id, itemId: fg3kw.id,
        description: fg3kw.name, qty: "5", uom: "SET", position: 0,
      }).onConflictDoNothing();

      await db.insert(schema.qkFollowups).values({
        tenantId, enquiryId: enq1.id, note: "Sent 3 kW Hybrid Solar Kit quote, awaiting PO.",
        dueAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).onConflictDoNothing();

      const rate1 = 326999;
      const qty1 = 5;
      const taxRate1 = 12;
      const subtotal1 = rate1 * qty1;
      const taxTotal1 = (subtotal1 * taxRate1) / 100;
      const [quote1] = await db.insert(schema.qkQuotations).values({
        tenantId,
        quotationNo: "QT-2026-001",
        version: 1,
        enquiryId: enq1.id,
        partyId: customer.id,
        status: "sent",
        validTill: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        subtotal: subtotal1.toFixed(2),
        taxTotal: taxTotal1.toFixed(2),
        grandTotal: (subtotal1 + taxTotal1).toFixed(2),
        terms: schema.DEFAULT_COMPANY_TERMS,
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();
      if (quote1) {
        await db.insert(schema.qkQuotationItems).values({
          tenantId, quotationId: quote1.id, itemId: fg3kw.id,
          description: fg3kw.name, hsn: "8541",
          qty: qty1.toFixed(3), uom: "SET", rate: rate1.toFixed(2), taxRate: taxRate1.toFixed(2), position: 0,
        }).onConflictDoNothing();
      }
    }

    if (enq2 && fg5kw) {
      await db.insert(schema.qkEnquiryItems).values({
        tenantId, enquiryId: enq2.id, itemId: fg5kw.id,
        description: fg5kw.name, qty: "2", uom: "SET", position: 0,
      }).onConflictDoNothing();

      await db.insert(schema.qkFollowups).values({
        tenantId, enquiryId: enq2.id, note: "Confirm 5 kW LFP battery backup hours with customer.",
        dueAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).onConflictDoNothing();

      const rate2 = 485000;
      const qty2 = 2;
      const taxRate2 = 12;
      const subtotal2 = rate2 * qty2;
      const taxTotal2 = (subtotal2 * taxRate2) / 100;
      const [quote2] = await db.insert(schema.qkQuotations).values({
        tenantId,
        quotationNo: "QT-2026-002",
        version: 1,
        enquiryId: enq2.id,
        partyId: customer.id,
        status: "sent",
        validTill: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        subtotal: subtotal2.toFixed(2),
        taxTotal: taxTotal2.toFixed(2),
        grandTotal: (subtotal2 + taxTotal2).toFixed(2),
        terms: schema.DEFAULT_COMPANY_TERMS,
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();
      if (quote2) {
        await db.insert(schema.qkQuotationItems).values({
          tenantId, quotationId: quote2.id, itemId: fg5kw.id,
          description: fg5kw.name, hsn: "8541",
          qty: qty2.toFixed(3), uom: "SET", rate: rate2.toFixed(2), taxRate: taxRate2.toFixed(2), position: 0,
        }).onConflictDoNothing();
      }
    }
    console.log("✓ Sample enquiries + quotations (2 each) seeded");
  } else {
    console.log("✓ Sample enquiries already exist");
  }

  // ── Sample processes + machines/tools + published BoMs (2 each, Phase 3) ─────
  const existingProcess = await db.query.qkProcesses.findFirst({
    where: and(eq(schema.qkProcesses.tenantId, tenantId), eq(schema.qkProcesses.code, "SOL-ASM-3KW")),
  });
  const existingBom = await db.query.qkBoms.findFirst({
    where: and(eq(schema.qkBoms.tenantId, tenantId), eq(schema.qkBoms.bomNo, "BOM-2026-001")),
  });
  if (!existingProcess && !existingBom) {
    const [m1] = await db.insert(schema.qkMachinesRef).values({
      tenantId, code: "SOL-TEST-01", name: "Solar Inverter & MPPT Test Bench", location: "Assembly Bay A",
    }).returning();
    const [m2] = await db.insert(schema.qkMachinesRef).values({
      tenantId, code: "LFP-CYC-01", name: "LFP Battery Load & BMS Tester", location: "Assembly Bay B",
    }).returning();
    await db.insert(schema.qkTools).values([
      { tenantId, code: "CRIMP-MC4", name: "MC4 Solar Crimping Toolset" },
      { tenantId, code: "TORQ-DC", name: "Insulated DC Torque Wrench" },
    ]).onConflictDoNothing();

    const [p1] = await db.insert(schema.qkProcesses).values({
      tenantId, code: "SOL-ASM-3KW", name: "3 kW Hybrid Solar Kit Integration",
      description: "Kit assembly, inverter pairing, LFP BMS check, and BOS testing.",
    }).returning();
    if (p1) {
      await db.insert(schema.qkProcessSteps).values([
        { tenantId, processId: p1.id, seq: 1, name: "Inverter & BOS Pre-wiring", machineRefId: m1?.id ?? null, setupMins: 20, runMinsPerUnit: "45.000", position: 0 },
        { tenantId, processId: p1.id, seq: 2, name: "LFP Battery Pairing & QC", machineRefId: m2?.id ?? null, setupMins: 15, runMinsPerUnit: "30.000", position: 1 },
      ]).onConflictDoNothing();
    }

    const [p2] = await db.insert(schema.qkProcesses).values({
      tenantId, code: "SOL-ASM-5KW", name: "5 kW Hybrid Solar Kit Integration",
      description: "Dual-battery 5 kW hybrid solar system integration and load test.",
    }).returning();
    if (p2) {
      await db.insert(schema.qkProcessSteps).values([
        { tenantId, processId: p2.id, seq: 1, name: "5 kW Hybrid Inverter Setup", machineRefId: m1?.id ?? null, setupMins: 25, runMinsPerUnit: "55.000", position: 0 },
        { tenantId, processId: p2.id, seq: 2, name: "Dual LFP Bank Load Test", machineRefId: m2?.id ?? null, setupMins: 20, runMinsPerUnit: "40.000", position: 1 },
      ]).onConflictDoNothing();
    }

    const pnl = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-PNL-610")) });
    const inv3 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-INV-3KW")) });
    const inv5 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-INV-5KW")) });
    const bat = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-BAT-5KWH")) });
    const prodUser = await db.query.users.findFirst({ where: eq(schema.users.email, "prod@acme.mfg") });

    if (fg3kw && pnl && inv3 && bat && p1) {
      const [bom1] = await db.insert(schema.qkBoms).values({
        tenantId, bomNo: "BOM-2026-001", version: 1, itemId: fg3kw.id, processId: p1.id,
        status: "published", outputQty: "1.000", uom: "SET",
        notes: "Waaree Radiance-Lite H 3 kW Hybrid Solar Kit BOM.",
        ...(prodUser ? { createdBy: prodUser.id } : {}),
      }).returning();
      if (bom1) {
        await db.insert(schema.qkBomComponents).values([
          { tenantId, bomId: bom1.id, itemId: pnl.id,  qty: "5.000", scrapPct: "0.00", uom: "NOS", position: 0 },
          { tenantId, bomId: bom1.id, itemId: inv3.id, qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 1 },
          { tenantId, bomId: bom1.id, itemId: bat.id,  qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 2 },
        ]).onConflictDoNothing();
      }
    }

    if (fg5kw && pnl && inv5 && bat && p2) {
      const [bom2] = await db.insert(schema.qkBoms).values({
        tenantId, bomNo: "BOM-2026-002", version: 1, itemId: fg5kw.id, processId: p2.id,
        status: "published", outputQty: "1.000", uom: "SET",
        notes: "Waaree 5 kW Hybrid Solar System Kit BOM.",
        ...(prodUser ? { createdBy: prodUser.id } : {}),
      }).returning();
      if (bom2) {
        await db.insert(schema.qkBomComponents).values([
          { tenantId, bomId: bom2.id, itemId: pnl.id,  qty: "8.000", scrapPct: "0.00", uom: "NOS", position: 0 },
          { tenantId, bomId: bom2.id, itemId: inv5.id, qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 1 },
          { tenantId, bomId: bom2.id, itemId: bat.id,  qty: "2.000", scrapPct: "0.00", uom: "NOS", position: 2 },
        ]).onConflictDoNothing();
      }
    }
    console.log("✓ Sample processes, machines/tools + published BoMs (2 each) seeded");
  } else {
    console.log("✓ Sample BoM / process already exist");
  }

  // ── Sample sales orders (2 records, Phase 4) ─────────────────────────────────
  const existingSo = await db.query.qkSalesOrders.findFirst({
    where: and(eq(schema.qkSalesOrders.tenantId, tenantId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")),
  });
  if (!existingSo && customer) {
    const srcQuote = await db.query.qkQuotations.findFirst({
      where: and(eq(schema.qkQuotations.tenantId, tenantId), eq(schema.qkQuotations.quotationNo, "QT-2026-001")),
    });
    if (srcQuote) {
      const quoteItems = await db.query.qkQuotationItems.findMany({
        where: eq(schema.qkQuotationItems.quotationId, srcQuote.id),
      });
      const [so1] = await db.insert(schema.qkSalesOrders).values({
        tenantId, soNo: "SO-2026-001", partyId: customer.id, quotationId: srcQuote.id,
        status: "confirmed",
        subtotal: srcQuote.subtotal, taxTotal: srcQuote.taxTotal, grandTotal: srcQuote.grandTotal,
        terms: srcQuote.terms,
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();
      if (so1) {
        await db.insert(schema.qkSoItems).values(
          quoteItems.map((it, i) => ({
            tenantId, soId: so1.id, itemId: it.itemId ?? null,
            description: it.description, hsn: it.hsn, qty: it.qty, uom: it.uom,
            rate: it.rate, taxRate: it.taxRate, position: i,
          }))
        ).onConflictDoNothing();
      }
      await db.update(schema.qkQuotations).set({ status: "accepted", updatedAt: new Date() })
        .where(eq(schema.qkQuotations.id, srcQuote.id));
    }

    if (fg5kw) {
      const rate = 485000, qty = 2, taxRate = 12;
      const subtotal = rate * qty;
      const taxTotal = (subtotal * taxRate) / 100;
      const [so2] = await db.insert(schema.qkSalesOrders).values({
        tenantId, soNo: "SO-2026-002", partyId: customer.id, status: "in_production",
        subtotal: subtotal.toFixed(2), taxTotal: taxTotal.toFixed(2), grandTotal: (subtotal + taxTotal).toFixed(2),
        terms: schema.DEFAULT_COMPANY_TERMS,
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();
      if (so2) {
        await db.insert(schema.qkSoItems).values({
          tenantId, soId: so2.id, itemId: fg5kw.id, description: fg5kw.name, hsn: "8541",
          qty: qty.toFixed(3), uom: "SET", rate: rate.toFixed(2), taxRate: taxRate.toFixed(2), position: 0,
        }).onConflictDoNothing();
      }
    }
    console.log("✓ Sample sales orders (2) seeded");
  } else {
    console.log("✓ Sample sales orders already exist");
  }

  // ── Sample purchase flow (2 each, Phase 6): PR → Waaree PO → GRN ─────────────
  const existingPo = await db.query.qkPurchaseOrders.findFirst({
    where: and(eq(schema.qkPurchaseOrders.tenantId, tenantId), eq(schema.qkPurchaseOrders.poNo, "PO-2026-001")),
  });
  if (!existingPo) {
    const supplier = await db.query.qkParties.findFirst({
      where: and(eq(schema.qkParties.tenantId, tenantId), eq(schema.qkParties.kind, "supplier")),
    });
    const pnl = await db.query.qkItems.findFirst({
      where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-PNL-610")),
    });
    const inv3 = await db.query.qkItems.findFirst({
      where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-INV-3KW")),
    });
    const storeUser = await db.query.users.findFirst({ where: eq(schema.users.email, "store@acme.mfg") });
    const adminUser = await db.query.users.findFirst({ where: eq(schema.users.email, "admin@acme.mfg") });
    const warehouse = await db.query.qkWarehouses.findFirst({
      where: and(eq(schema.qkWarehouses.tenantId, tenantId), eq(schema.qkWarehouses.isDefault, true)),
    }) ?? await db.query.qkWarehouses.findFirst({
      where: eq(schema.qkWarehouses.tenantId, tenantId),
    });

    if (supplier && pnl && inv3 && warehouse) {
      // PR-2026-001 & PR-2026-002
      const [pr1] = await db.insert(schema.qkPurchaseRequests).values({
        tenantId, prNo: "PR-2026-001", status: "ordered", source: "manual",
        notes: "Replenish Waaree 610Wp DCR Bi-Facial Solar Panels",
        ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      if (pr1) {
        await db.insert(schema.qkPrItems).values({
          tenantId, prId: pr1.id, itemId: pnl.id, description: pnl.name, qty: "50.000", uom: "NOS", position: 0,
        }).onConflictDoNothing();
      }

      const [pr2] = await db.insert(schema.qkPurchaseRequests).values({
        tenantId, prNo: "PR-2026-002", status: "submitted", source: "manual",
        notes: "Procure Waaree 3kW Hybrid Solar Inverters for Q1 orders",
        ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      if (pr2) {
        await db.insert(schema.qkPrItems).values({
          tenantId, prId: pr2.id, itemId: inv3.id, description: inv3.name, qty: "10.000", uom: "NOS", position: 0,
        }).onConflictDoNothing();
      }

      // PO-2026-001: Waaree Energies Ltd (partially received)
      const rate1 = 18500, qty1 = 50, taxRate1 = 12;
      const subtotal1 = rate1 * qty1;
      const taxTotal1 = (subtotal1 * taxRate1) / 100;
      const [po1] = await db.insert(schema.qkPurchaseOrders).values({
        tenantId, poNo: "PO-2026-001", supplierId: supplier.id, prId: pr1?.id ?? null,
        status: "approved",
        subtotal: subtotal1.toFixed(2), taxTotal: taxTotal1.toFixed(2), grandTotal: (subtotal1 + taxTotal1).toFixed(2),
        terms: schema.DEFAULT_COMPANY_TERMS, ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      let poItemId: string | null = null;
      if (po1) {
        const [poItem] = await db.insert(schema.qkPoItems).values({
          tenantId, poId: po1.id, itemId: pnl.id, description: pnl.name, hsn: pnl.hsn,
          qty: qty1.toFixed(3), uom: "NOS", rate: rate1.toFixed(2), taxRate: taxRate1.toFixed(2), receivedQty: "40.000", position: 0,
        }).returning();
        poItemId = poItem?.id ?? null;
        await db.insert(schema.qkPoApprovals).values([
          { tenantId, poId: po1.id, decision: "submitted", level: 1, ...(storeUser ? { decidedBy: storeUser.id } : {}) },
          { tenantId, poId: po1.id, decision: "approved",  level: 1, note: "Approved Waaree panel procurement", ...(adminUser ? { decidedBy: adminUser.id } : {}) },
        ]).onConflictDoNothing();
        await db.update(schema.qkPurchaseOrders).set({ status: "partially_received", updatedAt: new Date() })
          .where(eq(schema.qkPurchaseOrders.id, po1.id));

        // GRN-2026-001 & GRN-2026-002 from Waaree Energies Ltd
        const [grn1] = await db.insert(schema.qkGrn).values({
          tenantId, grnNo: "GRN-2026-001", poId: po1.id, supplierId: supplier.id, warehouseId: warehouse.id,
          supplierInvoiceNo: "WAE/2026/8841", ...(storeUser ? { createdBy: storeUser.id } : {}),
        }).returning();
        if (grn1) {
          await db.insert(schema.qkGrnItems).values({
            tenantId, grnId: grn1.id, poItemId, itemId: pnl.id, description: pnl.name,
            qty: "30.000", uom: "NOS", position: 0,
          }).onConflictDoNothing();
          await db.insert(schema.qkStockLedger).values({
            tenantId, warehouseId: warehouse.id, itemId: pnl.id, movementType: "in",
            quantityChange: "30.000", referenceType: "grn", referenceId: grn1.id, note: "GRN GRN-2026-001 (Waaree)",
            ...(storeUser ? { createdBy: storeUser.id } : {}),
          }).onConflictDoNothing();
        }

        const [grn2] = await db.insert(schema.qkGrn).values({
          tenantId, grnNo: "GRN-2026-002", poId: po1.id, supplierId: supplier.id, warehouseId: warehouse.id,
          supplierInvoiceNo: "WAE/2026/8902", ...(storeUser ? { createdBy: storeUser.id } : {}),
        }).returning();
        if (grn2) {
          await db.insert(schema.qkGrnItems).values({
            tenantId, grnId: grn2.id, poItemId, itemId: pnl.id, description: pnl.name,
            qty: "10.000", uom: "NOS", position: 0,
          }).onConflictDoNothing();
          await db.insert(schema.qkStockLedger).values({
            tenantId, warehouseId: warehouse.id, itemId: pnl.id, movementType: "in",
            quantityChange: "10.000", referenceType: "grn", referenceId: grn2.id, note: "GRN GRN-2026-002 (Waaree)",
            ...(storeUser ? { createdBy: storeUser.id } : {}),
          }).onConflictDoNothing();
        }
      }

      // PO-2026-002: Waaree Energies Ltd (pending approval)
      const rate2 = 84999, qty2 = 10, taxRate2 = 18;
      const subtotal2 = rate2 * qty2;
      const taxTotal2 = (subtotal2 * taxRate2) / 100;
      const [po2] = await db.insert(schema.qkPurchaseOrders).values({
        tenantId, poNo: "PO-2026-002", supplierId: supplier.id, prId: pr2?.id ?? null,
        status: "pending",
        subtotal: subtotal2.toFixed(2), taxTotal: taxTotal2.toFixed(2), grandTotal: (subtotal2 + taxTotal2).toFixed(2),
        terms: schema.DEFAULT_COMPANY_TERMS, ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      if (po2) {
        await db.insert(schema.qkPoItems).values({
          tenantId, poId: po2.id, itemId: inv3.id, description: inv3.name, hsn: inv3.hsn,
          qty: qty2.toFixed(3), uom: "NOS", rate: rate2.toFixed(2), taxRate: taxRate2.toFixed(2), receivedQty: "0.000", position: 0,
        }).onConflictDoNothing();
        await db.insert(schema.qkPoApprovals).values({
          tenantId, poId: po2.id, decision: "submitted", level: 1, ...(storeUser ? { decidedBy: storeUser.id } : {}),
        }).onConflictDoNothing();
      }
    }
    console.log("✓ Sample purchase flow (2 PR, 2 PO, 2 GRN) seeded");
  } else {
    console.log("✓ Sample purchase flow already exists");
  }

  // ── Sample billing data (2 each, Phase 7): invoices + deliveries + dispatches ─
  const existingInvoice = await db.query.qkInvoices.findFirst({
    where: and(eq(schema.qkInvoices.tenantId, tenantId), eq(schema.qkInvoices.invoiceNo, "INV-2026-001")),
  });
  if (!existingInvoice) {
    const billingCustomer = await db.query.qkParties.findFirst({
      where: and(eq(schema.qkParties.tenantId, tenantId), sql`${schema.qkParties.kind} in ('customer','both')`),
    });
    const so1 = await db.query.qkSalesOrders.findFirst({
      where: and(eq(schema.qkSalesOrders.tenantId, tenantId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")),
    });
    const so2 = await db.query.qkSalesOrders.findFirst({
      where: and(eq(schema.qkSalesOrders.tenantId, tenantId), eq(schema.qkSalesOrders.soNo, "SO-2026-002")),
    });

    if (billingCustomer) {
      // INV-2026-001: finalised invoice from SO-2026-001 (intra-state GST 12%).
      const subtotal1 = 1634995;
      const cgst1 = subtotal1 * 0.06;
      const sgst1 = subtotal1 * 0.06;
      const grandTotal1 = subtotal1 + cgst1 + sgst1;

      const [inv1] = await db.insert(schema.qkInvoices).values({
        tenantId,
        invoiceNo: "INV-2026-001",
        soId: so1?.id ?? null,
        partyId: billingCustomer.id,
        status: "finalised",
        dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        subtotal: subtotal1.toFixed(2),
        cgstTotal: cgst1.toFixed(2),
        sgstTotal: sgst1.toFixed(2),
        igstTotal: "0.00",
        taxTotal: (cgst1 + sgst1).toFixed(2),
        grandTotal: grandTotal1.toFixed(2),
        amountPaid: "0.00",
        terms: schema.DEFAULT_COMPANY_TERMS,
        notes: "5 Sets Waaree Radiance-Lite H 3 kW Hybrid Solar Kit",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      if (inv1 && so1) {
        const soItems = await db.query.qkSoItems.findMany({
          where: eq(schema.qkSoItems.soId, so1.id),
          orderBy: asc(schema.qkSoItems.position),
        });
        if (soItems.length > 0) {
          await db.insert(schema.qkInvoiceItems).values(
            soItems.map((it, i) => {
              const qty = Number(it.qty);
              const rate = Number(it.rate);
              const lineBase = qty * rate;
              const taxRate = Number(it.taxRate) || 12;
              const cgstLine = lineBase * (taxRate / 100) / 2;
              const sgstLine = cgstLine;
              return {
                tenantId,
                invoiceId: inv1.id,
                soItemId: it.id,
                description: it.description,
                hsn: it.hsn ?? null,
                qty: it.qty,
                uom: it.uom ?? null,
                rate: it.rate,
                taxRate: it.taxRate,
                cgst: cgstLine.toFixed(2),
                sgst: sgstLine.toFixed(2),
                igst: "0.00",
                lineTotal: (lineBase + cgstLine + sgstLine).toFixed(2),
                position: i,
              };
            })
          ).onConflictDoNothing();
        }
      }

      // INV-2026-002: draft invoice for SO-2026-002 (2 Sets Waaree 5 kW Hybrid Solar Kit).
      const subtotal2 = 970000;
      const cgst2 = subtotal2 * 0.06;
      const sgst2 = subtotal2 * 0.06;
      const [inv2] = await db.insert(schema.qkInvoices).values({
        tenantId,
        invoiceNo: "INV-2026-002",
        soId: so2?.id ?? null,
        partyId: billingCustomer.id,
        status: "draft",
        dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        subtotal: subtotal2.toFixed(2),
        cgstTotal: cgst2.toFixed(2),
        sgstTotal: sgst2.toFixed(2),
        igstTotal: "0.00",
        taxTotal: (cgst2 + sgst2).toFixed(2),
        grandTotal: (subtotal2 + cgst2 + sgst2).toFixed(2),
        amountPaid: "0.00",
        terms: schema.DEFAULT_COMPANY_TERMS,
        notes: "2 Sets Waaree 5 kW Hybrid Solar System Kit",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      // DEL-2026-001 & DEL-2026-002
      const [del1] = await db.insert(schema.qkDeliveries).values({
        tenantId,
        deliveryNo: "DEL-2026-001",
        soId: so1?.id ?? null,
        invoiceId: inv1?.id ?? null,
        partyId: billingCustomer.id,
        status: "dispatched",
        deliveryDate: new Date(),
        deliveryAddress: billingCustomer.shippingAddress ?? billingCustomer.billingAddress ?? "Pune, Maharashtra",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      const [del2] = await db.insert(schema.qkDeliveries).values({
        tenantId,
        deliveryNo: "DEL-2026-002",
        soId: so2?.id ?? null,
        invoiceId: inv2?.id ?? null,
        partyId: billingCustomer.id,
        status: "pending",
        deliveryDate: new Date(Date.now() + 2 * 24 * 3600 * 1000),
        deliveryAddress: billingCustomer.shippingAddress ?? billingCustomer.billingAddress ?? "Pune, Maharashtra",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      // DSP-2026-001 & DSP-2026-002
      if (del1) {
        const [dsp1] = await db.insert(schema.qkDispatches).values({
          tenantId,
          dispatchNo: "DSP-2026-001",
          deliveryId: del1.id,
          vehicleNo: "MH-12-WA-3001",
          lrNo: "LR/2026/7890",
          transporterName: "SafeExpress Solar Logistics",
          dispatchedAt: new Date(),
          estimatedArrivalAt: new Date(Date.now() + 2 * 24 * 3600 * 1000),
          ...(salesUser ? { createdBy: salesUser.id } : {}),
        }).returning();
        if (dsp1) {
          await db.insert(schema.qkDeliveryNotes).values({
            tenantId,
            dnNo: "DN-2026-001",
            dispatchId: dsp1.id,
            deliveryId: del1.id,
            invoiceId: inv1?.id ?? null,
            ...(salesUser ? { createdBy: salesUser.id } : {}),
          }).onConflictDoNothing();
        }
      }

      if (del2) {
        const [dsp2] = await db.insert(schema.qkDispatches).values({
          tenantId,
          dispatchNo: "DSP-2026-002",
          deliveryId: del2.id,
          vehicleNo: "MH-14-WA-5002",
          lrNo: "LR/2026/7912",
          transporterName: "BlueDart Surface",
          dispatchedAt: new Date(),
          estimatedArrivalAt: new Date(Date.now() + 3 * 24 * 3600 * 1000),
          ...(salesUser ? { createdBy: salesUser.id } : {}),
        }).returning();
        if (dsp2) {
          await db.insert(schema.qkDeliveryNotes).values({
            tenantId,
            dnNo: "DN-2026-002",
            dispatchId: dsp2.id,
            deliveryId: del2.id,
            invoiceId: inv2?.id ?? null,
            ...(salesUser ? { createdBy: salesUser.id } : {}),
          }).onConflictDoNothing();
        }
      }
    }
    console.log("✓ Sample billing data (2 invoices, 2 deliveries, 2 dispatches) seeded");
  } else {
    console.log("✓ Sample billing data already exists");
  }

  // ── Landing page config for quickito-demo ────────────────────────────────────
  await db.insert(schema.tenantLandingConfigs).values({
    tenantId,
    headline: "Smart manufacturing operations for growing teams",
    tagline: "Streamline enquiries, orders, inventory, and production in one place — built for SME manufacturers.",
    bodyText: "Acme Manufacturing runs on Quickito. From enquiry to dispatch, every step is tracked, every document is generated, and every team member knows what to do next.\n\nJoin hundreds of manufacturers who have simplified their operations with Quickito.",
    ctaLabel: "Sign in to Acme Manufacturing",
    ctaHref: "/sign-in",
    published: true,
  }).onConflictDoUpdate({
    target: schema.tenantLandingConfigs.tenantId,
    set: {
      headline: "Smart manufacturing operations for growing teams",
      tagline: "Streamline enquiries, orders, inventory, and production in one place — built for SME manufacturers.",
      published: true,
    },
  });
  console.log("✓ Landing page config seeded (published)");

  // ── 14-day Trial tenant ─────────────────────────────────────────────────────
  const TRIAL_SLUG = "quickito-trial";
  let trialTenant = await db.query.tenants.findFirst({
    where: eq(schema.tenants.slug, TRIAL_SLUG),
  });
  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  if (!trialTenant) {
    [trialTenant] = await db
      .insert(schema.tenants)
      .values({
        slug: TRIAL_SLUG,
        name: "Beta Precision Works",
        planId: starterPlanId,
        status: "trial",
        trialEndsAt,
        metadata: { vertical: "quickito", country: "IN", currency: "INR" },
      })
      .returning();
    console.log(`✓ Trial tenant created (id: ${trialTenant!.id})`);
  } else {
    if (!trialTenant.planId && starterPlanId) {
      await db.update(schema.tenants).set({ planId: starterPlanId }).where(eq(schema.tenants.id, trialTenant.id));
    }
    console.log("✓ Trial tenant already exists");
  }
  const trialTenantId = trialTenant!.id;

  if (starterPlanId) {
    await db.insert(schema.subscriptions).values({
      tenantId: trialTenantId,
      planId: starterPlanId,
      provider: "razorpay",
      providerSubscriptionId: `sub_${trialTenantId}`,
      status: "trialing",
      currentPeriodStart: new Date(),
      currentPeriodEnd: trialEndsAt,
    }).onConflictDoNothing();
  }

  for (const mod of coreModules) {
    const status = TRIAL_MODULE_IDS.includes(mod.moduleId) ? "active" : "disabled";
    await db
      .insert(schema.tenantModules)
      .values({ tenantId: trialTenantId, moduleId: mod.moduleId, status, installedBy: null })
      .onConflictDoUpdate({
        target: [schema.tenantModules.tenantId, schema.tenantModules.moduleId],
        set: { status },
      });
  }
  await db
    .insert(schema.qkCompanyProfile)
    .values({
      tenantId: trialTenantId,
      legalName: "Beta Precision Works Pvt Ltd",
      tradeName: "Beta Precision",
      email: "trial@beta.mfg",
      country: "India",
      stateCode: "27",
      defaultTerms: schema.DEFAULT_COMPANY_TERMS,
    })
    .onConflictDoNothing();
  await db
    .insert(schema.qkWarehouses)
    .values({ tenantId: trialTenantId, code: "MAIN", name: "Main Store", isDefault: true })
    .onConflictDoNothing();

  const existingTrialUser = await db.query.users.findFirst({
    where: eq(schema.users.email, "trial@beta.mfg"),
  });
  let trialUserId = existingTrialUser?.id;
  if (!trialUserId) {
    trialUserId = randomBytes(16).toString("hex");
    await db.insert(schema.users).values({
      id: trialUserId,
      email: "trial@beta.mfg",
      name: "Beta Trial Admin",
      emailVerified: true,
    });
    const hashed = await hashDemoPassword(DEMO_PASSWORD);
    await db.insert(schema.accounts).values({
      id: randomBytes(16).toString("hex"),
      accountId: trialUserId,
      providerId: "credential",
      userId: trialUserId,
      password: hashed,
    });
  }
  await db
    .insert(schema.memberships)
    .values({ tenantId: trialTenantId, userId: trialUserId, role: "owner" })
    .onConflictDoNothing();
  await db
    .insert(schema.qkRoleAssignments)
    .values({ tenantId: trialTenantId, userId: trialUserId, qkRole: "factory_admin", grantedBy: trialUserId })
    .onConflictDoNothing();
  console.log("✓ Trial tenant seeded (trial@beta.mfg / Demo@1234)");

  // ── SGK Enterprises (sgk-solars) tenant — Waaree Shop solar ERP seed ────────
  const SGK_SLUG = "sgk-solars";
  const customizePlanId = planIdByName.get("Customize") ?? growthPlanId;
  let sgkTenant = await db.query.tenants.findFirst({
    where: eq(schema.tenants.slug, SGK_SLUG),
  });
  if (!sgkTenant) {
    [sgkTenant] = await db
      .insert(schema.tenants)
      .values({
        slug: SGK_SLUG,
        name: "SGK Enterprises",
        planId: customizePlanId,
        status: "active",
        metadata: { vertical: "quickito", country: "IN", currency: "INR" },
      })
      .returning();
    console.log(`✓ SGK Enterprises tenant created (id: ${sgkTenant!.id})`);
  } else {
    console.log("✓ SGK Enterprises tenant already exists");
  }
  const sgkId = sgkTenant!.id;

  if (customizePlanId) {
    await db.insert(schema.subscriptions).values({
      tenantId: sgkId,
      planId: customizePlanId,
      provider: "razorpay",
      providerSubscriptionId: `sub_${sgkId}`,
      status: "active",
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    }).onConflictDoNothing();
  }

  for (const m of coreModules) {
    await db
      .insert(schema.tenantModules)
      .values({ tenantId: sgkId, moduleId: m.moduleId, status: "active", installedBy: null })
      .onConflictDoNothing();
  }
  await db
    .insert(schema.featureFlagOverrides)
    .values({ tenantId: sgkId, flag: "has_timelines", value: true })
    .onConflictDoNothing();

  await db
    .insert(schema.qkCompanyProfile)
    .values({
      tenantId: sgkId,
      legalName: "SGK Enterprises",
      tradeName: "SGK Enterprises",
      addressLine1: "#1759/2, 7th Block, RTO Road",
      addressLine2: "Vishweshwariah Layout, Muddinapalya",
      city: "Bengaluru",
      state: "Karnataka",
      stateCode: "29",
      pincode: "560091",
      country: "India",
      phone: "+91 78923 36151",
      email: "info@sgksolars.com",
      website: "https://sgksolars.com",
      defaultTerms: schema.DEFAULT_COMPANY_TERMS,
      policies: "Solar dealer and EPC company since 2018.",
    })
    .onConflictDoNothing();

  await db
    .insert(schema.qkWarehouses)
    .values([
      { tenantId: sgkId, code: "MAIN", name: "Main Store", location: "Muddinapalya, Bengaluru", isDefault: true },
      { tenantId: sgkId, code: "FG", name: "Finished Goods", location: "Dispatch Bay, Bengaluru" },
    ])
    .onConflictDoNothing();

  const sgkUsers = [
    { email: "owner@sgksolars.com", name: "SGK Owner", role: "owner" as const, qkRole: "factory_admin" as const },
    { email: "admin@sgksolars.com", name: "SGK Admin", role: "admin" as const, qkRole: "factory_admin" as const },
  ];
  let sgkOwnerId: string | null = null;
  for (const su of sgkUsers) {
    let u = await db.query.users.findFirst({ where: eq(schema.users.email, su.email) });
    if (!u) {
      [u] = await db
        .insert(schema.users)
        .values({ id: crypto.randomUUID(), email: su.email, name: su.name, emailVerified: true })
        .returning();
      await db.insert(schema.accounts).values({
        id: crypto.randomUUID(),
        userId: u!.id,
        accountId: u!.id,
        providerId: "credential",
        issuer: "local:credential",
        password: hashedPassword,
      }).onConflictDoNothing();
    }
    if (!sgkOwnerId) sgkOwnerId = u!.id;
    await db.insert(schema.memberships).values({ tenantId: sgkId, userId: u!.id, role: su.role }).onConflictDoNothing();
    await db.insert(schema.qkRoleAssignments).values({ tenantId: sgkId, userId: u!.id, qkRole: su.qkRole, grantedBy: u!.id }).onConflictDoNothing();
  }

  await db.insert(schema.qkUom).values([
    { tenantId: sgkId, code: "PCS", name: "Pieces" },
    { tenantId: sgkId, code: "NOS", name: "Numbers" },
    { tenantId: sgkId, code: "KG",  name: "Kilograms" },
    { tenantId: sgkId, code: "MTR", name: "Meters" },
    { tenantId: sgkId, code: "SET", name: "Sets" },
    { tenantId: sgkId, code: "LOT", name: "Lots" },
    { tenantId: sgkId, code: "BOX", name: "Boxes" },
  ]).onConflictDoNothing();

  const sgkNos = await db.query.qkUom.findFirst({ where: and(eq(schema.qkUom.tenantId, sgkId), eq(schema.qkUom.code, "NOS")) });
  const sgkSet = await db.query.qkUom.findFirst({ where: and(eq(schema.qkUom.tenantId, sgkId), eq(schema.qkUom.code, "SET")) });

  await db.insert(schema.qkItems).values([
    { tenantId: sgkId, code: "FG-SOL-3KW",  name: "Waaree Radiance-Lite H 3 kW Hybrid Solar Kit",     type: "finished_good", uomId: sgkSet?.id ?? sgkNos?.id ?? null, hsn: "8541", gstRate: "12.00", sellingPrice: "326999.00", standardCost: "265000.00", reorderLevel: "5.000" },
    { tenantId: sgkId, code: "FG-SOL-5KW",  name: "Waaree 5 kW Hybrid Solar System Kit",               type: "finished_good", uomId: sgkSet?.id ?? sgkNos?.id ?? null, hsn: "8541", gstRate: "12.00", sellingPrice: "485000.00", standardCost: "395000.00", reorderLevel: "3.000" },
    { tenantId: sgkId, code: "RM-PNL-610",  name: "Waaree 610Wp DCR Bi-Facial Solar Panel",            type: "raw_material",  uomId: sgkNos?.id ?? null,               hsn: "8541", gstRate: "12.00", standardCost: "18500.00",  reorderLevel: "25.000" },
    { tenantId: sgkId, code: "RM-INV-3KW",  name: "Waaree 3kW Hybrid Solar Inverter (Dual MPPT)",      type: "raw_material",  uomId: sgkNos?.id ?? null,               hsn: "8504", gstRate: "18.00", standardCost: "84999.00",  reorderLevel: "5.000" },
    { tenantId: sgkId, code: "RM-INV-5KW",  name: "Waaree 5kW Hybrid Solar Inverter (Dual MPPT)",      type: "raw_material",  uomId: sgkNos?.id ?? null,               hsn: "8504", gstRate: "18.00", standardCost: "99999.00",  reorderLevel: "5.000" },
    { tenantId: sgkId, code: "RM-BAT-5KWH", name: "Waaree 51.2V 100Ah (5.12 kWh) LFP Battery",         type: "raw_material",  uomId: sgkNos?.id ?? null,               hsn: "8507", gstRate: "18.00", standardCost: "72000.00",  reorderLevel: "5.000" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkParties).values([
    { tenantId: sgkId, kind: "supplier", name: "Waaree Energies Ltd",       city: "Mumbai",    state: "Maharashtra", stateCode: "27", gstin: "27AAACW1234F1Z5", email: "shop@waaree.com",            phone: "+91 22 6644 4444" },
    { tenantId: sgkId, kind: "customer", name: "Surya Rooftop EPC Pvt Ltd", city: "Bengaluru", state: "Karnataka",   stateCode: "29", gstin: "29AABCS5678G1Z9", email: "procurement@suryarooftop.in", phone: "+91 80 4000 1111" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkMovementReasons).values([
    { tenantId: sgkId, code: "OPENING",  description: "Opening stock",              movementType: "in" },
    { tenantId: sgkId, code: "GRN",      description: "Goods received",             movementType: "in" },
    { tenantId: sgkId, code: "ISSUE",    description: "Stock issued",               movementType: "out" },
    { tenantId: sgkId, code: "COUNT",    description: "Physical count adjustment",  movementType: "adjust" },
    { tenantId: sgkId, code: "SCRAP",    description: "Scrap / loss",               movementType: "adjust" },
    { tenantId: sgkId, code: "TRANSFER", description: "Inter-warehouse transfer",   movementType: "transfer" },
  ]).onConflictDoNothing();

  const sgkOpenReason = await db.query.qkMovementReasons.findFirst({ where: and(eq(schema.qkMovementReasons.tenantId, sgkId), eq(schema.qkMovementReasons.code, "OPENING")) });
  const sgkMainWh = await db.query.qkWarehouses.findFirst({ where: and(eq(schema.qkWarehouses.tenantId, sgkId), eq(schema.qkWarehouses.code, "MAIN")) });
  const sgkFgWh = await db.query.qkWarehouses.findFirst({ where: and(eq(schema.qkWarehouses.tenantId, sgkId), eq(schema.qkWarehouses.code, "FG")) });
  const sgkExistingLedger = await db.query.qkStockLedger.findFirst({ where: eq(schema.qkStockLedger.tenantId, sgkId) });
  if (!sgkExistingLedger && sgkOpenReason && sgkMainWh && sgkFgWh) {
    const sgkItemsList = await db.query.qkItems.findMany({ where: eq(schema.qkItems.tenantId, sgkId) });
    const sgkByCode = Object.fromEntries(sgkItemsList.map((it) => [it.code, it.id]));
    for (const o of [
      { code: "FG-SOL-3KW",  warehouseId: sgkFgWh.id,   qty: "12.000" },
      { code: "FG-SOL-5KW",  warehouseId: sgkFgWh.id,   qty: "8.000" },
      { code: "RM-PNL-610",  warehouseId: sgkMainWh.id, qty: "100.000" },
      { code: "RM-INV-3KW",  warehouseId: sgkMainWh.id, qty: "15.000" },
      { code: "RM-INV-5KW",  warehouseId: sgkMainWh.id, qty: "10.000" },
      { code: "RM-BAT-5KWH", warehouseId: sgkMainWh.id, qty: "18.000" },
    ]) {
      const itemId = sgkByCode[o.code];
      if (!itemId) continue;
      await db.insert(schema.qkStockLedger).values({
        tenantId: sgkId, warehouseId: o.warehouseId, itemId, movementType: "in", reasonId: sgkOpenReason.id,
        quantityChange: o.qty, referenceType: "opening", note: "Opening Waaree solar stock",
      });
    }
  }

  const sgkCustomer = await db.query.qkParties.findFirst({ where: and(eq(schema.qkParties.tenantId, sgkId), eq(schema.qkParties.kind, "customer")) });
  const sgkSupplier = await db.query.qkParties.findFirst({ where: and(eq(schema.qkParties.tenantId, sgkId), eq(schema.qkParties.kind, "supplier")) });
  const sgkFg3 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "FG-SOL-3KW")) });
  const sgkFg5 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "FG-SOL-5KW")) });
  const sgkPnl = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "RM-PNL-610")) });
  const sgkInv3 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "RM-INV-3KW")) });
  const sgkInv5 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "RM-INV-5KW")) });
  const sgkBat = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, sgkId), eq(schema.qkItems.code, "RM-BAT-5KWH")) });

  const sgkEnqExists = await db.query.qkEnquiries.findFirst({ where: and(eq(schema.qkEnquiries.tenantId, sgkId), eq(schema.qkEnquiries.enquiryNo, "ENQ-2026-001")) });
  if (!sgkEnqExists && sgkCustomer && sgkFg3 && sgkFg5) {
    const [e1] = await db.insert(schema.qkEnquiries).values({
      tenantId: sgkId, enquiryNo: "ENQ-2026-001", partyId: sgkCustomer.id,
      contactName: "Vikram Kulkarni", meta: { phone: "+91 78923 36151", owner: "Vikram Kulkarni" },
      subject: "5 Sets · Waaree Radiance-Lite H 3 kW Hybrid Solar Kit",
      details: "Residential rooftop hybrid kit requirement with 51.2V LFP battery.",
      status: "quoted", source: "email", expectedValue: "1634995.00",
      nextFollowUpAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    const [e2] = await db.insert(schema.qkEnquiries).values({
      tenantId: sgkId, enquiryNo: "ENQ-2026-002", partyId: sgkCustomer.id,
      contactName: "Vikram Kulkarni", meta: { phone: "+91 78923 36151", owner: "Vikram Kulkarni" },
      subject: "2 Sets · Waaree 5 kW Hybrid Solar System Kit",
      details: "Commercial 5 kW hybrid backup system with dual MPPT inverter.",
      status: "in_progress", source: "phone", expectedValue: "970000.00",
      nextFollowUpAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();

    if (e1) {
      await db.insert(schema.qkEnquiryItems).values({ tenantId: sgkId, enquiryId: e1.id, itemId: sgkFg3.id, description: sgkFg3.name, qty: "5", uom: "SET", position: 0 }).onConflictDoNothing();
      await db.insert(schema.qkFollowups).values({ tenantId: sgkId, enquiryId: e1.id, note: "Sent 3 kW Hybrid Solar Kit quote.", dueAt: new Date(Date.now() + 3 * 86400_000), ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
      const [q1] = await db.insert(schema.qkQuotations).values({
        tenantId: sgkId, quotationNo: "QT-2026-001", version: 1, enquiryId: e1.id, partyId: sgkCustomer.id,
        status: "accepted", validTill: new Date(Date.now() + 30 * 86400_000),
        subtotal: "1634995.00", taxTotal: "196199.40", grandTotal: "1831194.40",
        terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
      }).returning();
      if (q1) {
        await db.insert(schema.qkQuotationItems).values({
          tenantId: sgkId, quotationId: q1.id, itemId: sgkFg3.id, description: sgkFg3.name, hsn: "8541",
          qty: "5.000", uom: "SET", rate: "326999.00", taxRate: "12.00", position: 0,
        }).onConflictDoNothing();
      }
    }
    if (e2) {
      await db.insert(schema.qkEnquiryItems).values({ tenantId: sgkId, enquiryId: e2.id, itemId: sgkFg5.id, description: sgkFg5.name, qty: "2", uom: "SET", position: 0 }).onConflictDoNothing();
      await db.insert(schema.qkFollowups).values({ tenantId: sgkId, enquiryId: e2.id, note: "Follow up on 5 kW hybrid solar system.", dueAt: new Date(Date.now() + 2 * 86400_000), ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
      const [q2] = await db.insert(schema.qkQuotations).values({
        tenantId: sgkId, quotationNo: "QT-2026-002", version: 1, enquiryId: e2.id, partyId: sgkCustomer.id,
        status: "sent", validTill: new Date(Date.now() + 30 * 86400_000),
        subtotal: "970000.00", taxTotal: "116400.00", grandTotal: "1086400.00",
        terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
      }).returning();
      if (q2) {
        await db.insert(schema.qkQuotationItems).values({
          tenantId: sgkId, quotationId: q2.id, itemId: sgkFg5.id, description: sgkFg5.name, hsn: "8541",
          qty: "2.000", uom: "SET", rate: "485000.00", taxRate: "12.00", position: 0,
        }).onConflictDoNothing();
      }
    }
  }

  const sgkProcExists = await db.query.qkProcesses.findFirst({ where: and(eq(schema.qkProcesses.tenantId, sgkId), eq(schema.qkProcesses.code, "SOL-ASM-3KW")) });
  if (!sgkProcExists && sgkFg3 && sgkFg5 && sgkPnl && sgkInv3 && sgkInv5 && sgkBat) {
    const [m1] = await db.insert(schema.qkMachinesRef).values({ tenantId: sgkId, code: "SOL-TEST-01", name: "Solar Inverter & MPPT Test Bench", location: "Bengaluru Bay A" }).returning();
    const [m2] = await db.insert(schema.qkMachinesRef).values({ tenantId: sgkId, code: "LFP-CYC-01", name: "LFP Battery Load & BMS Tester", location: "Bengaluru Bay B" }).returning();
    await db.insert(schema.qkTools).values([
      { tenantId: sgkId, code: "CRIMP-MC4", name: "MC4 Solar Crimping Toolset" },
      { tenantId: sgkId, code: "TORQ-DC", name: "Insulated DC Torque Wrench" },
    ]).onConflictDoNothing();
    const [p1] = await db.insert(schema.qkProcesses).values({ tenantId: sgkId, code: "SOL-ASM-3KW", name: "3 kW Hybrid Solar Kit Integration", description: "Kit assembly, inverter pairing, LFP BMS check." }).returning();
    if (p1) {
      await db.insert(schema.qkProcessSteps).values([
        { tenantId: sgkId, processId: p1.id, seq: 1, name: "Inverter & BOS Pre-wiring", machineRefId: m1?.id ?? null, setupMins: 20, runMinsPerUnit: "45.000", position: 0 },
        { tenantId: sgkId, processId: p1.id, seq: 2, name: "LFP Battery Pairing & QC", machineRefId: m2?.id ?? null, setupMins: 15, runMinsPerUnit: "30.000", position: 1 },
      ]).onConflictDoNothing();
      const [b1] = await db.insert(schema.qkBoms).values({ tenantId: sgkId, bomNo: "BOM-2026-001", version: 1, itemId: sgkFg3.id, processId: p1.id, status: "published", outputQty: "1.000", uom: "SET", notes: "Waaree 3 kW Hybrid Solar Kit BOM.", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
      if (b1) {
        await db.insert(schema.qkBomComponents).values([
          { tenantId: sgkId, bomId: b1.id, itemId: sgkPnl.id, qty: "5.000", scrapPct: "0.00", uom: "NOS", position: 0 },
          { tenantId: sgkId, bomId: b1.id, itemId: sgkInv3.id, qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 1 },
          { tenantId: sgkId, bomId: b1.id, itemId: sgkBat.id, qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 2 },
        ]).onConflictDoNothing();
      }
    }
    const [p2] = await db.insert(schema.qkProcesses).values({ tenantId: sgkId, code: "SOL-ASM-5KW", name: "5 kW Hybrid Solar Kit Integration", description: "Dual-battery 5 kW hybrid solar system integration." }).returning();
    if (p2) {
      await db.insert(schema.qkProcessSteps).values([
        { tenantId: sgkId, processId: p2.id, seq: 1, name: "5 kW Hybrid Inverter Setup", machineRefId: m1?.id ?? null, setupMins: 25, runMinsPerUnit: "55.000", position: 0 },
        { tenantId: sgkId, processId: p2.id, seq: 2, name: "Dual LFP Bank Load Test", machineRefId: m2?.id ?? null, setupMins: 20, runMinsPerUnit: "40.000", position: 1 },
      ]).onConflictDoNothing();
      const [b2] = await db.insert(schema.qkBoms).values({ tenantId: sgkId, bomNo: "BOM-2026-002", version: 1, itemId: sgkFg5.id, processId: p2.id, status: "published", outputQty: "1.000", uom: "SET", notes: "Waaree 5 kW Hybrid Solar Kit BOM.", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
      if (b2) {
        await db.insert(schema.qkBomComponents).values([
          { tenantId: sgkId, bomId: b2.id, itemId: sgkPnl.id, qty: "8.000", scrapPct: "0.00", uom: "NOS", position: 0 },
          { tenantId: sgkId, bomId: b2.id, itemId: sgkInv5.id, qty: "1.000", scrapPct: "0.00", uom: "NOS", position: 1 },
          { tenantId: sgkId, bomId: b2.id, itemId: sgkBat.id, qty: "2.000", scrapPct: "0.00", uom: "NOS", position: 2 },
        ]).onConflictDoNothing();
      }
    }
  }

  const sgkSoExists = await db.query.qkSalesOrders.findFirst({ where: and(eq(schema.qkSalesOrders.tenantId, sgkId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")) });
  if (!sgkSoExists && sgkCustomer && sgkFg3 && sgkFg5) {
    const q1 = await db.query.qkQuotations.findFirst({ where: and(eq(schema.qkQuotations.tenantId, sgkId), eq(schema.qkQuotations.quotationNo, "QT-2026-001")) });
    const [so1] = await db.insert(schema.qkSalesOrders).values({
      tenantId: sgkId, soNo: "SO-2026-001", partyId: sgkCustomer.id, quotationId: q1?.id ?? null,
      status: "confirmed", subtotal: "1634995.00", taxTotal: "196199.40", grandTotal: "1831194.40",
      terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    if (so1) {
      await db.insert(schema.qkSoItems).values({ tenantId: sgkId, soId: so1.id, itemId: sgkFg3.id, description: sgkFg3.name, hsn: "8541", qty: "5.000", uom: "SET", rate: "326999.00", taxRate: "12.00", position: 0 }).onConflictDoNothing();
    }
    const [so2] = await db.insert(schema.qkSalesOrders).values({
      tenantId: sgkId, soNo: "SO-2026-002", partyId: sgkCustomer.id, status: "in_production",
      subtotal: "970000.00", taxTotal: "116400.00", grandTotal: "1086400.00",
      terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    if (so2) {
      await db.insert(schema.qkSoItems).values({ tenantId: sgkId, soId: so2.id, itemId: sgkFg5.id, description: sgkFg5.name, hsn: "8541", qty: "2.000", uom: "SET", rate: "485000.00", taxRate: "12.00", position: 0 }).onConflictDoNothing();
    }
  }

  const sgkPoExists = await db.query.qkPurchaseOrders.findFirst({ where: and(eq(schema.qkPurchaseOrders.tenantId, sgkId), eq(schema.qkPurchaseOrders.poNo, "PO-2026-001")) });
  if (!sgkPoExists && sgkSupplier && sgkPnl && sgkInv3 && sgkMainWh) {
    const [pr1] = await db.insert(schema.qkPurchaseRequests).values({ tenantId: sgkId, prNo: "PR-2026-001", status: "ordered", source: "manual", notes: "Replenish Waaree 610Wp DCR Solar Panels", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
    if (pr1) await db.insert(schema.qkPrItems).values({ tenantId: sgkId, prId: pr1.id, itemId: sgkPnl.id, description: sgkPnl.name, qty: "50.000", uom: "NOS", position: 0 }).onConflictDoNothing();
    const [pr2] = await db.insert(schema.qkPurchaseRequests).values({ tenantId: sgkId, prNo: "PR-2026-002", status: "submitted", source: "manual", notes: "Procure Waaree 3kW Hybrid Solar Inverters", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
    if (pr2) await db.insert(schema.qkPrItems).values({ tenantId: sgkId, prId: pr2.id, itemId: sgkInv3.id, description: sgkInv3.name, qty: "10.000", uom: "NOS", position: 0 }).onConflictDoNothing();

    const [po1] = await db.insert(schema.qkPurchaseOrders).values({
      tenantId: sgkId, poNo: "PO-2026-001", supplierId: sgkSupplier.id, prId: pr1?.id ?? null, status: "partially_received",
      subtotal: "925000.00", taxTotal: "111000.00", grandTotal: "1036000.00", terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    if (po1) {
      const [pi1] = await db.insert(schema.qkPoItems).values({
        tenantId: sgkId, poId: po1.id, itemId: sgkPnl.id, description: sgkPnl.name, hsn: "8541",
        qty: "50.000", uom: "NOS", rate: "18500.00", taxRate: "12.00", receivedQty: "40.000", position: 0,
      }).returning();
      await db.insert(schema.qkPoApprovals).values([
        { tenantId: sgkId, poId: po1.id, decision: "submitted", level: 1, ...(sgkOwnerId ? { decidedBy: sgkOwnerId } : {}) },
        { tenantId: sgkId, poId: po1.id, decision: "approved", level: 1, note: "Approved Waaree panel PO", ...(sgkOwnerId ? { decidedBy: sgkOwnerId } : {}) },
      ]).onConflictDoNothing();
      const [g1] = await db.insert(schema.qkGrn).values({ tenantId: sgkId, grnNo: "GRN-2026-001", poId: po1.id, supplierId: sgkSupplier.id, warehouseId: sgkMainWh.id, supplierInvoiceNo: "WAE/2026/8841", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
      if (g1) {
        await db.insert(schema.qkGrnItems).values({ tenantId: sgkId, grnId: g1.id, poItemId: pi1?.id ?? null, itemId: sgkPnl.id, description: sgkPnl.name, qty: "30.000", uom: "NOS", position: 0 }).onConflictDoNothing();
        await db.insert(schema.qkStockLedger).values({ tenantId: sgkId, warehouseId: sgkMainWh.id, itemId: sgkPnl.id, movementType: "in", quantityChange: "30.000", referenceType: "grn", referenceId: g1.id, note: "GRN GRN-2026-001 (Waaree)", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
      }
      const [g2] = await db.insert(schema.qkGrn).values({ tenantId: sgkId, grnNo: "GRN-2026-002", poId: po1.id, supplierId: sgkSupplier.id, warehouseId: sgkMainWh.id, supplierInvoiceNo: "WAE/2026/8902", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).returning();
      if (g2) {
        await db.insert(schema.qkGrnItems).values({ tenantId: sgkId, grnId: g2.id, poItemId: pi1?.id ?? null, itemId: sgkPnl.id, description: sgkPnl.name, qty: "10.000", uom: "NOS", position: 0 }).onConflictDoNothing();
        await db.insert(schema.qkStockLedger).values({ tenantId: sgkId, warehouseId: sgkMainWh.id, itemId: sgkPnl.id, movementType: "in", quantityChange: "10.000", referenceType: "grn", referenceId: g2.id, note: "GRN GRN-2026-002 (Waaree)", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
      }
    }

    const [po2] = await db.insert(schema.qkPurchaseOrders).values({
      tenantId: sgkId, poNo: "PO-2026-002", supplierId: sgkSupplier.id, prId: pr2?.id ?? null, status: "pending",
      subtotal: "849990.00", taxTotal: "152998.20", grandTotal: "1002988.20", terms: schema.DEFAULT_COMPANY_TERMS, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    if (po2) {
      await db.insert(schema.qkPoItems).values({
        tenantId: sgkId, poId: po2.id, itemId: sgkInv3.id, description: sgkInv3.name, hsn: "8504",
        qty: "10.000", uom: "NOS", rate: "84999.00", taxRate: "18.00", receivedQty: "0.000", position: 0,
      }).onConflictDoNothing();
      await db.insert(schema.qkPoApprovals).values({ tenantId: sgkId, poId: po2.id, decision: "submitted", level: 1, ...(sgkOwnerId ? { decidedBy: sgkOwnerId } : {}) }).onConflictDoNothing();
    }
  }

  const sgkInvExists = await db.query.qkInvoices.findFirst({ where: and(eq(schema.qkInvoices.tenantId, sgkId), eq(schema.qkInvoices.invoiceNo, "INV-2026-001")) });
  if (!sgkInvExists && sgkCustomer) {
    const so1 = await db.query.qkSalesOrders.findFirst({ where: and(eq(schema.qkSalesOrders.tenantId, sgkId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")) });
    const so2 = await db.query.qkSalesOrders.findFirst({ where: and(eq(schema.qkSalesOrders.tenantId, sgkId), eq(schema.qkSalesOrders.soNo, "SO-2026-002")) });
    const [inv1] = await db.insert(schema.qkInvoices).values({
      tenantId: sgkId, invoiceNo: "INV-2026-001", soId: so1?.id ?? null, partyId: sgkCustomer.id, status: "finalised",
      dueDate: new Date(Date.now() + 30 * 86400_000), subtotal: "1634995.00", cgstTotal: "98099.70", sgstTotal: "98099.70", igstTotal: "0.00",
      taxTotal: "196199.40", grandTotal: "1831194.40", amountPaid: "0.00", terms: schema.DEFAULT_COMPANY_TERMS,
      notes: "5 Sets Waaree Radiance-Lite H 3 kW Hybrid Solar Kit", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    const [inv2] = await db.insert(schema.qkInvoices).values({
      tenantId: sgkId, invoiceNo: "INV-2026-002", soId: so2?.id ?? null, partyId: sgkCustomer.id, status: "draft",
      dueDate: new Date(Date.now() + 30 * 86400_000), subtotal: "970000.00", cgstTotal: "58200.00", sgstTotal: "58200.00", igstTotal: "0.00",
      taxTotal: "116400.00", grandTotal: "1086400.00", amountPaid: "0.00", terms: schema.DEFAULT_COMPANY_TERMS,
      notes: "2 Sets Waaree 5 kW Hybrid Solar System Kit", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();

    const [del1] = await db.insert(schema.qkDeliveries).values({
      tenantId: sgkId, deliveryNo: "DEL-2026-001", soId: so1?.id ?? null, invoiceId: inv1?.id ?? null, partyId: sgkCustomer.id,
      status: "dispatched", deliveryDate: new Date(), deliveryAddress: "Bengaluru, Karnataka", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();
    const [del2] = await db.insert(schema.qkDeliveries).values({
      tenantId: sgkId, deliveryNo: "DEL-2026-002", soId: so2?.id ?? null, invoiceId: inv2?.id ?? null, partyId: sgkCustomer.id,
      status: "pending", deliveryDate: new Date(Date.now() + 2 * 86400_000), deliveryAddress: "Bengaluru, Karnataka", ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
    }).returning();

    if (del1) {
      const [dsp1] = await db.insert(schema.qkDispatches).values({
        tenantId: sgkId, dispatchNo: "DSP-2026-001", deliveryId: del1.id, vehicleNo: "KA-01-SG-3001", lrNo: "LR/2026/7890",
        transporterName: "SafeExpress Solar Logistics", dispatchedAt: new Date(), estimatedArrivalAt: new Date(Date.now() + 2 * 86400_000),
        ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
      }).returning();
      if (dsp1) await db.insert(schema.qkDeliveryNotes).values({ tenantId: sgkId, dnNo: "DN-2026-001", dispatchId: dsp1.id, deliveryId: del1.id, invoiceId: inv1?.id ?? null, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
    }
    if (del2) {
      const [dsp2] = await db.insert(schema.qkDispatches).values({
        tenantId: sgkId, dispatchNo: "DSP-2026-002", deliveryId: del2.id, vehicleNo: "KA-01-SG-5002", lrNo: "LR/2026/7912",
        transporterName: "BlueDart Surface", dispatchedAt: new Date(), estimatedArrivalAt: new Date(Date.now() + 3 * 86400_000),
        ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}),
      }).returning();
      if (dsp2) await db.insert(schema.qkDeliveryNotes).values({ tenantId: sgkId, dnNo: "DN-2026-002", dispatchId: dsp2.id, deliveryId: del2.id, invoiceId: inv2?.id ?? null, ...(sgkOwnerId ? { createdBy: sgkOwnerId } : {}) }).onConflictDoNothing();
    }
  }

  await db.insert(schema.tenantLandingConfigs).values({
    tenantId: sgkId,
    headline: "Solar Dealer & EPC Company in Karnataka",
    tagline: "SGK Enterprises — Rooftop solar, on-grid, off-grid & hybrid systems, solar water pumps, and street lights since 2018.",
    bodyText: "Serving homes, farms, villages, and businesses across Karnataka and India from our Bengaluru head office (#1759/2, 7th Block, RTO Road, Vishweshwariah Layout, Muddinapalya, Bengaluru 560091).\n\nCall or WhatsApp +91 78923 36151 · info@sgksolars.com · https://sgksolars.com",
    ctaLabel: "Sign in to SGK Enterprises",
    ctaHref: "/sign-in",
    published: true,
  }).onConflictDoUpdate({
    target: schema.tenantLandingConfigs.tenantId,
    set: {
      headline: "Solar Dealer & EPC Company in Karnataka",
      tagline: "SGK Enterprises — Rooftop solar, on-grid, off-grid & hybrid systems, solar water pumps, and street lights since 2018.",
      bodyText: "Serving homes, farms, villages, and businesses across Karnataka and India from our Bengaluru head office (#1759/2, 7th Block, RTO Road, Vishweshwariah Layout, Muddinapalya, Bengaluru 560091).\n\nCall or WhatsApp +91 78923 36151 · info@sgksolars.com · https://sgksolars.com",
      ctaLabel: "Sign in to SGK Enterprises",
      ctaHref: "/sign-in",
      published: true,
    },
  });
  console.log("✓ SGK Enterprises (sgk-solars) seeded (owner@sgksolars.com / Demo@1234)");

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Quickito demo tenant: http://quickito-demo.localhost:3000");
  console.log("Quickito trial tenant: http://quickito-trial.localhost:3000");
  console.log("SGK Enterprises tenant: http://sgk-solars.localhost:3000");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("owner@acme.mfg      / Demo@1234  (owner · Sparky)");
  console.log("admin@acme.mfg      / Demo@1234  (admin · Ravi)");
  console.log("owner@sgksolars.com / Demo@1234  (SGK Enterprises owner)");
  console.log("admin@sgksolars.com / Demo@1234  (SGK Enterprises admin)");
  console.log("sales@acme.mfg  / Demo@1234  (sales)");
  console.log("store@acme.mfg  / Demo@1234  (store keeper)");
  console.log("prod@acme.mfg   / Demo@1234  (production manager)");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("\nQuickito seeding complete.");

  await client.end();
}

main().catch((err) => {
  console.error("Quickito seed failed:", err);
  process.exit(1);
});

