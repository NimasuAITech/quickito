import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@nimasu/config";
import * as schema from "./schema.generate";
import { eq, and, sql, asc } from "drizzle-orm";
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
  { email: "admin@acme.mfg",    name: "Ravi Admin",    role: "owner"  as const, qkRole: "factory_admin"      as const },
  { email: "sales@acme.mfg",    name: "Sara Sales",    role: "member" as const, qkRole: "sales"              as const },
  { email: "store@acme.mfg",    name: "Kiran Store",   role: "member" as const, qkRole: "store_keeper"       as const },
  { email: "prod@acme.mfg",     name: "Priya Prod",    role: "member" as const, qkRole: "production_manager" as const },
];

// Active modules for Demo (14 modules = ₹1,176/mo) and Trial (7 modules = ₹588/mo) at $1/module.
const CORE_MODULE_IDS = [
  "file-service",
  "qk-billing",
  "branding",
  "landing-page",
  "audit",
  "qk-enquiry",
  "qk-sales",
  "support",
  "qk-bom",
  "qk-compliance",
  "notifications",
  "qk-inventory",
  "feature-flags",
  "qk-purchase",
];
const TRIAL_MODULE_IDS = [
  "file-service",
  "qk-billing",
  "branding",
  "landing-page",
  "qk-enquiry",
  "qk-sales",
  "notifications",
];

async function main() {
  console.log("Seeding Quickito (manufacturing) data...");

  // ── Feature flags ─────────────────────────────────────────────────────────
  const flags = [
    { flag: "qk:enquiry",    description: "Quickito: Enquiry & Quotation",   defaultValue: false },
    { flag: "qk:sales",      description: "Quickito: Sales Orders",          defaultValue: false },
    { flag: "qk:purchase",   description: "Quickito: Purchase Management",   defaultValue: false },
    { flag: "qk:inventory",  description: "Quickito: Inventory Management",  defaultValue: false },
    { flag: "qk:bom",        description: "Quickito: BoM & Process",         defaultValue: false },
    { flag: "qk:production", description: "Quickito: Production Planning",   defaultValue: false },
    { flag: "qk:jobwork",    description: "Quickito: Job Work",              defaultValue: false },
    { flag: "qk:quality",    description: "Quickito: Quality Assurance",     defaultValue: false },
    { flag: "qk:billing",    description: "Quickito: Billing & Dispatch",    defaultValue: false },
    { flag: "qk:compliance", description: "Quickito: GST / e-invoice",       defaultValue: false },
    { flag: "qk:machines",   description: "Quickito: Machine Management",    defaultValue: false },
    { flag: "qk:analytics",  description: "Quickito: Analytics & Reporting", defaultValue: false },
  ];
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
  console.log("✓ Plans (Starter ₹499, Growth ₹1049)");

  // ── Module registry ($1/mo default per module) ────────────────────────────
  const coreModules = [
    { moduleId: "branding",      manifest: { id: "branding",      name: "Branding",      version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "landing-page",  manifest: { id: "landing-page",  name: "Landing Page",  version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "audit",         manifest: { id: "audit",         name: "Audit Logs",    version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "feature-flags", manifest: { id: "feature-flags", name: "Feature Flags", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "file-service",  manifest: { id: "file-service",  name: "File Service",  version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "payments",      manifest: { id: "payments",      name: "Payments",      version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "notifications", manifest: { id: "notifications", name: "Notifications", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "ai-gateway",    manifest: { id: "ai-gateway",    name: "AI Gateway",    version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "support",       manifest: { id: "support",       name: "Support & Helpdesk", version: "1.0.0", category: "platform", navItems: [], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "true" },
    { moduleId: "qk-enquiry",    manifest: { id: "qk-enquiry",    name: "Quickito: Enquiry & Quotation", version: "1.0.0", category: "vertical", navItems: [
      { id: "enquiries", label: "Enquiries", href: "/dashboard/enquiries", icon: "clipboard", requiredRole: "sales" },
      { id: "quotations", label: "Quotations", href: "/dashboard/quotations", icon: "file", requiredRole: "sales" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-inventory",  manifest: { id: "qk-inventory",  name: "Quickito: Inventory", version: "1.0.0", category: "vertical", navItems: [
      { id: "inventory", label: "Stock", href: "/dashboard/inventory", icon: "boxes", requiredRole: "store_keeper" },
      { id: "movements", label: "Movements", href: "/dashboard/inventory/movements", icon: "history", requiredRole: "store_keeper" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-bom",        manifest: { id: "qk-bom",        name: "Quickito: BoM & Process", version: "1.0.0", category: "vertical", navItems: [
      { id: "bom", label: "BoM", href: "/dashboard/bom", icon: "layers", requiredRole: "production_manager" },
      { id: "processes", label: "Processes", href: "/dashboard/bom/processes", icon: "workflow", requiredRole: "production_manager" },
      { id: "resources", label: "Machines & Tools", href: "/dashboard/bom/resources", icon: "wrench", requiredRole: "production_manager" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-sales",      manifest: { id: "qk-sales",      name: "Quickito: Sales Orders", version: "1.0.0", category: "vertical", navItems: [
      { id: "sales-orders", label: "Sales Orders", href: "/dashboard/sales-orders", icon: "shopping-cart", requiredRole: "sales" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-purchase",   manifest: { id: "qk-purchase",   name: "Quickito: Purchase", version: "1.0.0", category: "vertical", navItems: [
      { id: "purchase-requests", label: "Purchase Requests", href: "/dashboard/purchase/requests", icon: "clipboard-list", requiredRole: "purchase" },
      { id: "purchase-orders", label: "Purchase Orders", href: "/dashboard/purchase/orders", icon: "shopping-bag", requiredRole: "purchase" },
      { id: "approvals", label: "PO Approvals", href: "/dashboard/purchase/approvals", icon: "check-circle", requiredRole: "purchase" },
      { id: "grn", label: "Goods Receipt", href: "/dashboard/purchase/grn", icon: "package-check", requiredRole: "purchase" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
    { moduleId: "qk-billing",    manifest: { id: "qk-billing",    name: "Quickito: Billing & Dispatch", version: "1.0.0", category: "vertical", navItems: [
      { id: "invoices",   label: "Invoices",   href: "/dashboard/billing/invoices",   icon: "file-text", requiredRole: "sales" },
      { id: "deliveries", label: "Deliveries", href: "/dashboard/billing/deliveries", icon: "truck",     requiredRole: "store_keeper" },
      { id: "dispatches", label: "Dispatches", href: "/dashboard/billing/dispatches", icon: "package",   requiredRole: "store_keeper" },
    ], pricing: { priceMonthlyUsd: 1, currencyOverrides: {} } }, isCore: "false" },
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

  // ── Install core modules on demo tenant ─────────────────────────────────────
  for (const moduleId of CORE_MODULE_IDS) {
    await db.insert(schema.tenantModules)
      .values({ tenantId, moduleId, status: "active", installedBy: null })
      .onConflictDoNothing();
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
      defaultTerms: "1. Payment due within 30 days.\n2. Goods once sold will not be taken back.\n3. Subject to Pune jurisdiction.",
      policies: "Warranty: 12 months against manufacturing defects.",
    }).onConflictDoNothing();
    console.log("✓ Company profile seeded");
  } else {
    console.log("✓ Company profile already exists");
  }

  // ── UoM + item + party + warehouse masters ──────────────────────────────────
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
  const kg = await db.query.qkUom.findFirst({
    where: and(eq(schema.qkUom.tenantId, tenantId), eq(schema.qkUom.code, "KG")),
  });

  await db.insert(schema.qkItems).values([
    { tenantId, code: "FG-001", name: "Steel Bracket Assembly", type: "finished_good", uomId: nos?.id ?? null, hsn: "7308", gstRate: "18.00", sellingPrice: "450.00", standardCost: "300.00", reorderLevel: "50.000" },
    { tenantId, code: "RM-001", name: "MS Sheet 2mm",           type: "raw_material",  uomId: kg?.id ?? null,  hsn: "7208", gstRate: "18.00", standardCost: "65.00",  reorderLevel: "500.000" },
    { tenantId, code: "RM-002", name: "Zinc Bolt M8",           type: "raw_material",  uomId: nos?.id ?? null, hsn: "7318", gstRate: "18.00", standardCost: "3.50",   reorderLevel: "1000.000" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkParties).values([
    { tenantId, kind: "customer", name: "Bharat Auto Components", city: "Chennai", state: "Tamil Nadu", stateCode: "33", gstin: "33XYZAB6789K1Z2", email: "buy@bharatauto.in", phone: "+91 44 4000 1111" },
    { tenantId, kind: "supplier", name: "Prime Steel Traders",   city: "Pune",    state: "Maharashtra", stateCode: "27", gstin: "27PQRST4321L1Z9", email: "sales@primesteel.in", phone: "+91 20 5000 2222" },
  ]).onConflictDoNothing();

  await db.insert(schema.qkWarehouses).values([
    { tenantId, code: "MAIN", name: "Main Store", location: "Ground Floor", isDefault: true },
    { tenantId, code: "FG",   name: "Finished Goods", location: "Dispatch Bay" },
  ]).onConflictDoNothing();
  console.log("✓ Masters (UoM, items, parties, warehouses) seeded");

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
      { code: "FG-001", warehouseId: fgWh.id,   qty: "120.000" },
      { code: "RM-001", warehouseId: mainWh.id, qty: "800.000" },
      { code: "RM-002", warehouseId: mainWh.id, qty: "2500.000" },
    ];
    for (const o of opening) {
      const itemId = byCode[o.code];
      if (!itemId) continue;
      await db.insert(schema.qkStockLedger).values({
        tenantId, warehouseId: o.warehouseId, itemId,
        movementType: "in", reasonId: openingReason.id,
        quantityChange: o.qty, referenceType: "opening", note: "Opening stock",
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
      .onConflictDoNothing();

    await db.insert(schema.qkRoleAssignments)
      .values({ tenantId, userId, qkRole: u.qkRole, grantedBy: userId })
      .onConflictDoNothing();
  }
  console.log("✓ Demo users ready");

  // ── Enable qk:enquiry flag for the demo tenant ──────────────────────────────
  await db.insert(schema.featureFlagOverrides)
    .values({ tenantId, flag: "qk:enquiry", value: true })
    .onConflictDoNothing();
  await db.insert(schema.featureFlagOverrides)
    .values({ tenantId, flag: "qk:billing", value: true })
    .onConflictDoNothing();

  // ── Sample enquiries + a quotation (Phase 1) ────────────────────────────────
  const customer = await db.query.qkParties.findFirst({
    where: and(eq(schema.qkParties.tenantId, tenantId), eq(schema.qkParties.kind, "customer")),
  });
  const fgItem = await db.query.qkItems.findFirst({
    where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "FG-001")),
  });
  const salesUser = await db.query.users.findFirst({ where: eq(schema.users.email, "sales@acme.mfg") });

  const existingEnquiry = await db.query.qkEnquiries.findFirst({
    where: and(eq(schema.qkEnquiries.tenantId, tenantId), eq(schema.qkEnquiries.enquiryNo, "ENQ-2026-001")),
  });
  if (!existingEnquiry && customer) {
    const [enq] = await db.insert(schema.qkEnquiries).values({
      tenantId,
      enquiryNo: "ENQ-2026-001",
      partyId: customer.id,
      contactName: "Purchase Dept",
      subject: "500 nos Steel Bracket Assembly",
      details: "Bulk order enquiry for Q1 production line.",
      status: "quoted",
      source: "email",
      expectedValue: "225000.00",
      nextFollowUpAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      ...(salesUser ? { createdBy: salesUser.id } : {}),
    }).returning();

    await db.insert(schema.qkEnquiries).values({
      tenantId,
      enquiryNo: "ENQ-2026-002",
      partyId: customer.id,
      subject: "Custom fabrication — mounting frames",
      status: "new",
      source: "phone",
      expectedValue: "80000.00",
      nextFollowUpAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      ...(salesUser ? { createdBy: salesUser.id } : {}),
    }).onConflictDoNothing();

    if (enq && fgItem) {
      await db.insert(schema.qkEnquiryItems).values({
        tenantId, enquiryId: enq.id, itemId: fgItem.id,
        description: "Steel Bracket Assembly", qty: "500", uom: "NOS", position: 0,
      }).onConflictDoNothing();

      await db.insert(schema.qkFollowups).values({
        tenantId, enquiryId: enq.id, note: "Sent initial quote, awaiting confirmation.",
        dueAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).onConflictDoNothing();

      const existingQuote = await db.query.qkQuotations.findFirst({
        where: and(eq(schema.qkQuotations.tenantId, tenantId), eq(schema.qkQuotations.quotationNo, "QT-2026-001")),
      });
      if (!existingQuote) {
        const rate = 450;
        const qty = 500;
        const taxRate = 18;
        const subtotal = rate * qty;
        const taxTotal = (subtotal * taxRate) / 100;
        const [quote] = await db.insert(schema.qkQuotations).values({
          tenantId,
          quotationNo: "QT-2026-001",
          version: 1,
          enquiryId: enq.id,
          partyId: customer.id,
          status: "sent",
          validTill: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          subtotal: subtotal.toFixed(2),
          taxTotal: taxTotal.toFixed(2),
          grandTotal: (subtotal + taxTotal).toFixed(2),
          terms: "1. 50% advance. 2. Delivery in 3 weeks. 3. Prices valid 30 days.",
          ...(salesUser ? { createdBy: salesUser.id } : {}),
        }).returning();
        if (quote) {
          await db.insert(schema.qkQuotationItems).values({
            tenantId, quotationId: quote.id, itemId: fgItem.id,
            description: "Steel Bracket Assembly", hsn: "7308",
            qty: qty.toFixed(3), uom: "NOS", rate: rate.toFixed(2), taxRate: taxRate.toFixed(2), position: 0,
          }).onConflictDoNothing();
        }
      }
    }
    console.log("✓ Sample enquiries + quotation seeded");
  } else {
    console.log("✓ Sample enquiries already exist");
  }

  // ── Sample process + machine/tool + published BoM (Phase 3) ──────────────────
  const existingProcess = await db.query.qkProcesses.findFirst({
    where: and(eq(schema.qkProcesses.tenantId, tenantId), eq(schema.qkProcesses.code, "CNC-TURN")),
  });
  if (!existingProcess) {
    const [machine] = await db.insert(schema.qkMachinesRef).values({
      tenantId, code: "CNC-01", name: "CNC Lathe 01", location: "Shop Floor A",
    }).returning();
    await db.insert(schema.qkTools).values({ tenantId, code: "JIG-01", name: "Bracket Drilling Jig" }).onConflictDoNothing();

    const [process] = await db.insert(schema.qkProcesses).values({
      tenantId, code: "CNC-TURN", name: "CNC Turning & Assembly",
      description: "Turn, drill, and assemble the steel bracket.",
    }).returning();
    if (process) {
      await db.insert(schema.qkProcessSteps).values([
        { tenantId, processId: process.id, seq: 1, name: "CNC Turning", machineRefId: machine?.id ?? null, setupMins: 30, runMinsPerUnit: "1.500", position: 0 },
        { tenantId, processId: process.id, seq: 2, name: "Assembly & QC", setupMins: 10, runMinsPerUnit: "0.800", position: 1 },
      ]).onConflictDoNothing();
    }

    const rm1 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-001")) });
    const rm2 = await db.query.qkItems.findFirst({ where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-002")) });
    const prodUser = await db.query.users.findFirst({ where: eq(schema.users.email, "prod@acme.mfg") });
    if (fgItem && rm1 && rm2 && process) {
      const [bom] = await db.insert(schema.qkBoms).values({
        tenantId, bomNo: "BOM-2026-001", version: 1, itemId: fgItem.id, processId: process.id,
        status: "published", outputQty: "1.000", uom: "NOS",
        notes: "Standard bracket build.",
        ...(prodUser ? { createdBy: prodUser.id } : {}),
      }).returning();
      if (bom) {
        await db.insert(schema.qkBomComponents).values([
          { tenantId, bomId: bom.id, itemId: rm1.id, qty: "0.750", scrapPct: "5.00", uom: "KG", position: 0 },
          { tenantId, bomId: bom.id, itemId: rm2.id, qty: "4.000", scrapPct: "0.00", uom: "NOS", position: 1 },
        ]).onConflictDoNothing();
      }
    }
    console.log("✓ Sample process, machine/tool + published BoM seeded");
  } else {
    console.log("✓ Sample BoM / process already exist");
  }

  // ── Sample sales orders (Phase 4) ────────────────────────────────────────────
  const existingSo = await db.query.qkSalesOrders.findFirst({
    where: and(eq(schema.qkSalesOrders.tenantId, tenantId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")),
  });
  if (!existingSo) {
    // SO-2026-001: converted from the seeded quotation QT-2026-001 (status confirmed).
    const srcQuote = await db.query.qkQuotations.findFirst({
      where: and(eq(schema.qkQuotations.tenantId, tenantId), eq(schema.qkQuotations.quotationNo, "QT-2026-001")),
    });
    if (srcQuote && customer) {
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

    // SO-2026-002: a direct draft order.
    if (customer) {
      const rate = 120, qty = 200, taxRate = 18;
      const subtotal = rate * qty;
      const taxTotal = (subtotal * taxRate) / 100;
      const [so2] = await db.insert(schema.qkSalesOrders).values({
        tenantId, soNo: "SO-2026-002", partyId: customer.id, status: "draft",
        subtotal: subtotal.toFixed(2), taxTotal: taxTotal.toFixed(2), grandTotal: (subtotal + taxTotal).toFixed(2),
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();
      if (so2) {
        await db.insert(schema.qkSoItems).values({
          tenantId, soId: so2.id, description: "Mounting Plate (direct order)", hsn: "7308",
          qty: qty.toFixed(3), uom: "NOS", rate: rate.toFixed(2), taxRate: taxRate.toFixed(2), position: 0,
        }).onConflictDoNothing();
      }
    }
    console.log("✓ Sample sales orders seeded");
  } else {
    console.log("✓ Sample sales orders already exist");
  }

  // ── Sample purchase flow (Phase 6): PR → approved PO → GRN into stock ────────
  const existingPo = await db.query.qkPurchaseOrders.findFirst({
    where: and(eq(schema.qkPurchaseOrders.tenantId, tenantId), eq(schema.qkPurchaseOrders.poNo, "PO-2026-001")),
  });
  if (!existingPo) {
    const supplier = await db.query.qkParties.findFirst({
      where: and(eq(schema.qkParties.tenantId, tenantId), eq(schema.qkParties.kind, "supplier")),
    });
    const rawItem = await db.query.qkItems.findFirst({
      where: and(eq(schema.qkItems.tenantId, tenantId), eq(schema.qkItems.code, "RM-001")),
    });
    const storeUser = await db.query.users.findFirst({ where: eq(schema.users.email, "store@acme.mfg") });
    const adminUser = await db.query.users.findFirst({ where: eq(schema.users.email, "admin@acme.mfg") });
    const warehouse = await db.query.qkWarehouses.findFirst({
      where: and(eq(schema.qkWarehouses.tenantId, tenantId), eq(schema.qkWarehouses.isDefault, true)),
    }) ?? await db.query.qkWarehouses.findFirst({
      where: eq(schema.qkWarehouses.tenantId, tenantId),
    });

    if (supplier && rawItem && warehouse) {
      // PR-2026-001: a submitted indent for the raw material.
      const [pr] = await db.insert(schema.qkPurchaseRequests).values({
        tenantId, prNo: "PR-2026-001", status: "ordered", source: "manual",
        notes: "Replenish MS Sheet stock for Q1 line",
        ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      if (pr) {
        await db.insert(schema.qkPrItems).values({
          tenantId, prId: pr.id, itemId: rawItem.id, description: rawItem.name, qty: "1000.000", uom: "KG", position: 0,
        }).onConflictDoNothing();
      }

      // PO-2026-001: raised from the PR, approved, awaiting receipt.
      const rate = 65, qty = 1000, taxRate = 18;
      const subtotal = rate * qty;
      const taxTotal = (subtotal * taxRate) / 100;
      const [po] = await db.insert(schema.qkPurchaseOrders).values({
        tenantId, poNo: "PO-2026-001", supplierId: supplier.id, prId: pr?.id ?? null,
        status: "approved",
        subtotal: subtotal.toFixed(2), taxTotal: taxTotal.toFixed(2), grandTotal: (subtotal + taxTotal).toFixed(2),
        terms: "30 days credit", ...(storeUser ? { createdBy: storeUser.id } : {}),
      }).returning();
      let poItemId: string | null = null;
      if (po) {
        const [poItem] = await db.insert(schema.qkPoItems).values({
          tenantId, poId: po.id, itemId: rawItem.id, description: rawItem.name, hsn: rawItem.hsn,
          qty: qty.toFixed(3), uom: "KG", rate: rate.toFixed(2), taxRate: taxRate.toFixed(2), receivedQty: "600.000", position: 0,
        }).returning();
        poItemId = poItem?.id ?? null;
        await db.insert(schema.qkPoApprovals).values([
          { tenantId, poId: po.id, decision: "submitted", level: 1, ...(storeUser ? { decidedBy: storeUser.id } : {}) },
          { tenantId, poId: po.id, decision: "approved",  level: 1, note: "Approved within budget", ...(adminUser ? { decidedBy: adminUser.id } : {}) },
        ]).onConflictDoNothing();
        // Partial receipt happened → PO is partially received.
        await db.update(schema.qkPurchaseOrders).set({ status: "partially_received", updatedAt: new Date() })
          .where(eq(schema.qkPurchaseOrders.id, po.id));

        // GRN-2026-001: received 600 of 1000, posting into the stock ledger.
        const [grn] = await db.insert(schema.qkGrn).values({
          tenantId, grnNo: "GRN-2026-001", poId: po.id, supplierId: supplier.id, warehouseId: warehouse.id,
          supplierInvoiceNo: "PST/2026/8841", ...(storeUser ? { createdBy: storeUser.id } : {}),
        }).returning();
        if (grn) {
          await db.insert(schema.qkGrnItems).values({
            tenantId, grnId: grn.id, poItemId, itemId: rawItem.id, description: rawItem.name,
            qty: "600.000", uom: "KG", position: 0,
          }).onConflictDoNothing();
          // Post the receipt into the immutable stock ledger (balance trigger does the rest).
          await db.insert(schema.qkStockLedger).values({
            tenantId, warehouseId: warehouse.id, itemId: rawItem.id, movementType: "in",
            quantityChange: "600.000", referenceType: "grn", referenceId: grn.id, note: "GRN GRN-2026-001",
            ...(storeUser ? { createdBy: storeUser.id } : {}),
          }).onConflictDoNothing();
        }
      }
    }
    console.log("✓ Sample purchase flow seeded");
  } else {
    console.log("✓ Sample purchase flow already exists");
  }

  // ── Sample billing data (Phase 7): invoice + delivery + dispatch ──────────────
  const existingInvoice = await db.query.qkInvoices.findFirst({
    where: and(eq(schema.qkInvoices.tenantId, tenantId), eq(schema.qkInvoices.invoiceNo, "INV-2026-001")),
  });
  if (!existingInvoice) {
    const customer = await db.query.qkParties.findFirst({
      where: and(eq(schema.qkParties.tenantId, tenantId), sql`${schema.qkParties.kind} in ('customer','both')`),
    });
    const so1 = await db.query.qkSalesOrders.findFirst({
      where: and(eq(schema.qkSalesOrders.tenantId, tenantId), eq(schema.qkSalesOrders.soNo, "SO-2026-001")),
    });
    const salesUser = await db.query.users.findFirst({
      where: eq(schema.users.email, "sales@acme.mfg"),
    });

    if (customer) {
      // INV-2026-001: finalised invoice from SO-2026-001 (intra-state GST).
      const subtotal = 41200;
      const cgst = 3708;
      const sgst = 3708;
      const grandTotal = subtotal + cgst + sgst;

      const [inv] = await db.insert(schema.qkInvoices).values({
        tenantId,
        invoiceNo: "INV-2026-001",
        soId: so1?.id ?? null,
        partyId: customer.id,
        status: "finalised",
        dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        subtotal: subtotal.toFixed(2),
        cgstTotal: cgst.toFixed(2),
        sgstTotal: sgst.toFixed(2),
        igstTotal: "0.00",
        taxTotal: (cgst + sgst).toFixed(2),
        grandTotal: grandTotal.toFixed(2),
        amountPaid: "0.00",
        terms: "Net 30",
        notes: "Delivery as per PO terms",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      if (inv && so1) {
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
              const taxRate = Number(it.taxRate) || 18;
              const cgstLine = lineBase * (taxRate / 100) / 2;
              const sgstLine = cgstLine;
              return {
                tenantId,
                invoiceId: inv.id,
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

      // INV-2026-002: draft invoice for a different amount.
      await db.insert(schema.qkInvoices).values({
        tenantId,
        invoiceNo: "INV-2026-002",
        soId: null,
        partyId: customer.id,
        status: "draft",
        subtotal: "18000.00",
        cgstTotal: "1620.00",
        sgstTotal: "1620.00",
        igstTotal: "0.00",
        taxTotal: "3240.00",
        grandTotal: "21240.00",
        amountPaid: "0.00",
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).onConflictDoNothing();

      // DEL-2026-001: delivery linked to the finalised invoice.
      const [del1] = await db.insert(schema.qkDeliveries).values({
        tenantId,
        deliveryNo: "DEL-2026-001",
        soId: so1?.id ?? null,
        invoiceId: inv?.id ?? null,
        partyId: customer.id,
        status: "dispatched",
        deliveryDate: new Date(),
        deliveryAddress: customer.shippingAddress ?? customer.billingAddress ?? null,
        ...(salesUser ? { createdBy: salesUser.id } : {}),
      }).returning();

      // DSP-2026-001: dispatch record for the delivery.
      if (del1) {
        const [dsp] = await db.insert(schema.qkDispatches).values({
          tenantId,
          dispatchNo: "DSP-2026-001",
          deliveryId: del1.id,
          vehicleNo: "MH-12-AB-1234",
          lrNo: "LR/2026/7890",
          transporterName: "Rajesh Roadlines",
          dispatchedAt: new Date(),
          estimatedArrivalAt: new Date(Date.now() + 2 * 24 * 3600 * 1000),
          ...(salesUser ? { createdBy: salesUser.id } : {}),
        }).returning();

        if (dsp) {
          await db.insert(schema.qkDeliveryNotes).values({
            tenantId,
            dnNo: "DN-2026-001",
            dispatchId: dsp.id,
            deliveryId: del1.id,
            invoiceId: inv?.id ?? null,
            ...(salesUser ? { createdBy: salesUser.id } : {}),
          }).onConflictDoNothing();
        }
      }
    }
    console.log("✓ Sample billing data seeded");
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

  for (const moduleId of TRIAL_MODULE_IDS) {
    await db
      .insert(schema.tenantModules)
      .values({ tenantId: trialTenantId, moduleId, status: "active", installedBy: null })
      .onConflictDoNothing();
  }
  for (const flag of ["qk:enquiry", "qk:sales", "qk:purchase", "qk:inventory", "qk:bom", "qk:billing"]) {
    await db
      .insert(schema.featureFlagOverrides)
      .values({ tenantId: trialTenantId, flag, value: true })
      .onConflictDoNothing();
  }
  for (const moduleId of TRIAL_MODULE_IDS) {
    await db
      .insert(schema.tenantModules)
      .values({ tenantId: trialTenantId, moduleId, status: "active", installedBy: null })
      .onConflictDoNothing();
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

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("Quickito demo tenant: http://quickito-demo.localhost:3000");
  console.log("Quickito trial tenant: http://quickito-trial.localhost:3000");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("admin@acme.mfg  / Demo@1234  (factory admin)");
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

