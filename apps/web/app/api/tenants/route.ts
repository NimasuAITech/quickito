import { randomInt } from "node:crypto";
import { sendSignupEmails } from "@/lib/signup-email";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@nimasu/auth/server";
import {
  db,
  tenants,
  tenantModules,
  featureFlagDefinitions,
  featureFlagOverrides,
  memberships,
  plans,
  subscriptions,
  qkRoleAssignments,
  qkCompanyProfile,
  qkWarehouses,
  users,
  DEFAULT_COMPANY_TERMS,
} from "@/lib/active-db";
import { eq } from "drizzle-orm";
import { env } from "@nimasu/config";
import { detectGeoFromHeaders, DEFAULT_MODULE_PRICES_USD, convertFromUsd } from "@/lib/currency";
import { TRIAL_DAYS } from "@/lib/trial-billing";

// Modules every new Quickito tenant gets (mirrors seed CORE_MODULE_IDS).
const CORE_MODULE_IDS = [
  "branding", "file-service", "notifications", "ai-gateway",
  "qk-enquiry", "qk-inventory", "qk-bom", "qk-sales", "qk-purchase",
];
// Flags switched on for the trial (the shipped qk modules).
const TRIAL_FLAGS = ["qk:enquiry", "qk:inventory", "qk:bom", "qk:sales", "qk:purchase"];

const APPROVAL_MINUTES = 15;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


// Find a slug not already taken, appending -2, -3, … on collision.
/** Random 10-character subdomain; the alphabet is lowercase because hostnames ignore case. */
function newSlug(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      companyName?: string;
      email?: string;
      password?: string;
      contactName?: string;
      phone?: string;
      country?: string;
      currency?: string;
    };

    const companyName = body.companyName?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";

    if (!companyName || !email || !password) {
      return NextResponse.json({ error: "Company name, email, and password are required" }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    // Pre-check duplicate email to avoid half-provisioned state (user creation is near-last).
    const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (existingUser) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    const slug = newSlug();
    const geo = detectGeoFromHeaders(req.headers);
    const country = body.country?.trim().toUpperCase() || geo.country;
    const currency = body.currency?.trim().toUpperCase() || geo.currency;
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    const starterPlan = await db.query.plans.findFirst({ where: eq(plans.name, "Starter") });

    // Create owner user first via better-auth; if subsequent DB transaction fails, clean up the user.
    const signUp = await auth.api.signUpEmail({
      body: { email, password, name: body.contactName?.trim() || companyName },
    });
    const userId = signUp?.user?.id;
    if (!userId) throw new Error("Failed to create owner account");

    try {
      await db.transaction(async (tx) => {
        // 1. Tenant (14-day trial + geo-detected currency + starter plan)
        const [tenant] = await tx
          .insert(tenants)
          .values({
            slug,
            name: companyName,
            planId: starterPlan?.id ?? null,
            status: "trial",
            trialEndsAt,
            metadata: { vertical: "quickito", country, currency, autoApproveAt: new Date(Date.now() + APPROVAL_MINUTES * 60_000).toISOString() },
          })
          .returning();
        if (!tenant) throw new Error("Failed to create tenant");
        const tenantId = tenant.id;

        // 1b. Subscription record (trialing)
        if (starterPlan) {
          await tx.insert(subscriptions).values({
            tenantId,
            planId: starterPlan.id,
            provider: currency === "INR" ? "razorpay" : "stripe",
            providerSubscriptionId: `sub_${tenantId}`,
            status: "trialing",
            currentPeriodStart: new Date(),
            currentPeriodEnd: trialEndsAt,
          }).onConflictDoNothing();
        }

        // 2. Install core modules with per-module costing persisted in config
        await tx.insert(tenantModules).values(
          CORE_MODULE_IDS.map((moduleId) => {
            const priceUsd = DEFAULT_MODULE_PRICES_USD[moduleId] ?? 0;
            const priceLocal = convertFromUsd(priceUsd, currency);
            return {
              tenantId,
              moduleId,
              status: "active" as const,
              installedBy: null,
              config: {
                priceMonthlyUsd: priceUsd,
                priceMonthlyLocal: priceLocal,
                currency,
                subscribedAt: new Date().toISOString(),
              },
            };
          })
        ).onConflictDoNothing();

        // 3. Enable trial feature flags (overrides need a matching definition)
        await tx.insert(featureFlagDefinitions).values(TRIAL_FLAGS.map((flag) => ({ flag }))).onConflictDoNothing();
        await tx.insert(featureFlagOverrides).values(
          TRIAL_FLAGS.map((flag) => ({ tenantId, flag, value: true }))
        ).onConflictDoNothing();

        // 4. Minimal company profile (seller block for documents)
        await tx.insert(qkCompanyProfile).values({
          tenantId,
          legalName: companyName,
          tradeName: companyName,
          email,
          defaultTerms: DEFAULT_COMPANY_TERMS,
          ...(body.phone ? { phone: body.phone.trim() } : {}),
        }).onConflictDoNothing();

        // 5. Default warehouse (so inventory / SO flows aren't empty)
        await tx.insert(qkWarehouses).values({
          tenantId, code: "MAIN", name: "Main Store", isDefault: true,
        }).onConflictDoNothing();

        // 6. Link user to the new tenant as owner + factory_admin
        await tx.insert(memberships).values({ tenantId, userId, role: "owner" }).onConflictDoNothing();
        await tx.insert(qkRoleAssignments).values({ tenantId, userId, qkRole: "factory_admin", grantedBy: userId }).onConflictDoNothing();
      });
    } catch (txErr) {
      await db.delete(users).where(eq(users.id, userId)).catch(() => {});
      throw txErr;
    }

    const domain = env.PLATFORM_DOMAIN ?? "localhost:3000";
    const loginUrl = `${domain.includes("localhost") ? "http" : "https"}://${slug}.${domain}/sign-in`;

    await sendSignupEmails({ email, companyName, loginUrl, minutes: APPROVAL_MINUTES });

    return NextResponse.json({ data: { slug, loginUrl } }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to provision tenant";
    // better-auth throws on duplicate email too — surface as 409 when recognizable.
    const status = /exist|already/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

