import { withTenant } from "@nimasu/qk-db";
import { qkItems, qkParties, qkWarehouses } from "@nimasu/qk-db";
import { count, eq } from "drizzle-orm";
import { getCompanyProfile } from "./company";

export interface QkSetupSummary {
  hasCompanyProfile: boolean;
  hasGstin: boolean;
  itemCount: number;
  partyCount: number;
  warehouseCount: number;
}

// Counts + profile completeness for the Quickito dashboard setup checklist.
// Resilient to running in a non-quickito schema (returns zeros).
export async function getSetupSummary(tenantId: string): Promise<QkSetupSummary> {
  try {
    const profile = await getCompanyProfile(tenantId);
    const counts = await withTenant(tenantId, async (tx) => {
      const [items, parties, warehouses] = await Promise.all([
        tx.select({ value: count() }).from(qkItems).where(eq(qkItems.tenantId, tenantId)),
        tx.select({ value: count() }).from(qkParties).where(eq(qkParties.tenantId, tenantId)),
        tx.select({ value: count() }).from(qkWarehouses).where(eq(qkWarehouses.tenantId, tenantId)),
      ]);
      return {
        itemCount: items[0]?.value ?? 0,
        partyCount: parties[0]?.value ?? 0,
        warehouseCount: warehouses[0]?.value ?? 0,
      };
    });
    return {
      hasCompanyProfile: !!profile,
      hasGstin: !!profile?.gstin,
      ...counts,
    };
  } catch (err) {
    if (err instanceof Error && /does not exist/i.test(err.message)) {
      return { hasCompanyProfile: false, hasGstin: false, itemCount: 0, partyCount: 0, warehouseCount: 0 };
    }
    throw err;
  }
}

