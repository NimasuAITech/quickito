import { hasFeature } from "@nimasu/platform-feature-flags";
import type { FeatureFlag } from "@nimasu/types";

export interface TimelineRow { id: string; label: string; sub: string; status: string; start: number; end: number; href: string | null }

export const TIMELINE_FEATURE_FLAG = "has_timelines" as FeatureFlag;

/**
 * Checks per-tenant platform feature flag (`has_timelines` via
 * @nimasu/platform-feature-flags: tenant override → plan → definition),
 * falling back to `FEATURE_TIMELINE` env var ("all" or comma-separated slugs).
 */
export async function timelineEnabled(tenantId: string, slug: string): Promise<boolean> {
  try {
    if (await hasFeature(tenantId, TIMELINE_FEATURE_FLAG)) return true;
  } catch {
    // Fall back to env var if platform flag store/Redis is unavailable
  }
  const flag = process.env["FEATURE_TIMELINE"] ?? "";
  return flag === "all" || flag.split(",").map((s) => s.trim()).includes(slug);
}

export function toTimeline(rows: any[], base: string | null): TimelineRow[] {
  return rows.flatMap((r) => {
    const start = r.createdAt ?? r.orderDate ?? r.invoiceDate ?? r.quoteDate ?? r.deliveryDate ?? r.dispatchedAt;
    if (!start) return [];
    const end = r.nextFollowUpAt ?? r.validTill ?? r.expectedDispatchAt ?? r.dueDate ?? r.actualArrivalAt ?? r.estimatedArrivalAt ?? start;
    const label = r.enquiryNo ?? r.quotationNo ?? r.quoteNo ?? r.soNo ?? r.invoiceNo ?? r.deliveryNo ?? r.dispatchNo;
    return [{ id: r.id, label, sub: r.partyName ?? "", status: String(r.status ?? "dispatched").replace(/_/g, " "), start: +new Date(start), end: +new Date(end), href: base ? `${base}/${r.id}` : null }];
  });
}
