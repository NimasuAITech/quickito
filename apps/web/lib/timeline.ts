export interface TimelineRow { id: string; label: string; sub: string; status: string; start: number; end: number; href: string | null }

/** FEATURE_TIMELINE = "all", or a comma-separated list of tenant slugs. Unset = off. */
export function timelineEnabled(slug: string) {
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
