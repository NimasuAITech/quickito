import { requireTenantContext } from "@/lib/tenant";
import { batchWithTenant, users, memberships, auditLogs } from "@nimasu/db-core";
import { and, desc, eq, gte, ilike, lte } from "drizzle-orm";

const PAGE_SIZE = 50;

const ACTION_LABELS: Record<string, string> = {
  "qk:enquiry.created": "Enquiry created",
  "qk:enquiry.updated": "Enquiry updated",
  "qk:enquiry.status_changed": "Enquiry status changed",
  "qk:quotation.created": "Quotation created",
  "qk:quotation.status_changed": "Quotation status changed",
  "qk:bom.created": "BOM created",
  "qk:bom.updated": "BOM updated",
  "qk:bom.published": "BOM published",
  "qk:process.created": "Process created",
  "qk:process.updated": "Process updated",
  "qk:machine.created": "Machine added",
  "qk:tool.created": "Tool added",
  "qk:stock.adjusted": "Stock adjusted",
  "qk:stock.transferred": "Stock transferred",
  "qk:purchase_request.created": "Purchase request created",
  "qk:purchase_order.created": "Purchase order created",
  "qk:purchase_order.submitted": "Purchase order submitted",
  "qk:purchase_order.approved": "Purchase order approved",
  "qk:purchase_order.rejected": "Purchase order rejected",
  "qk:grn.received": "GRN received",
  "qk:sales_order.created": "Sales order created",
  "qk:sales_order.status_changed": "Sales order status changed",
  "qk:sales_order.fulfilled": "Sales order fulfilled",
  "qk:invoice.created": "Invoice created",
  "qk:invoice.finalised": "Invoice finalised",
  "qk:invoice.cancelled": "Invoice cancelled",
  "qk:delivery.created": "Delivery created",
  "qk:delivery.status_changed": "Delivery status changed",
  "qk:dispatch.created": "Dispatch created",
  "qk:followup.created": "Follow-up created",
  "qk:followup.completed": "Follow-up completed",
  "qk:company-profile.updated": "Company profile updated",
  "telemetry:file.upload": "File uploaded",
};

function labelFor(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._:]/g, " ");
}

// Resolve the RESOURCE cell. Domain events carry resourceType/resourceId;
// telemetry (and other) events instead record the page path in metadata.path.
// Returns the display label, an optional hover title (full value), and an
// optional suffix (e.g. page-view duration) so the column is never blank.
function resourceFor(log: {
  resourceType: string | null;
  resourceId: string | null;
  metadata: unknown;
}): { label: string; title?: string; suffix?: string } {
  if (log.resourceType) {
    return {
      label: log.resourceId
        ? `${log.resourceType} #${log.resourceId.slice(0, 8)}`
        : log.resourceType,
      title: log.resourceId ? `${log.resourceType} ${log.resourceId}` : log.resourceType,
    };
  }

  const meta = (log.metadata ?? {}) as Record<string, unknown>;
  const path = typeof meta.path === "string" ? meta.path : undefined;
  if (path) {
    const pretty = path.replace(/^\/dashboard\/?/, "") || "dashboard";
    const seconds = typeof meta.durationSeconds === "number" ? meta.durationSeconds : undefined;
    return {
      label: pretty,
      title: path,
      ...(seconds !== undefined ? { suffix: `${seconds}s` } : {}),
    };
  }

  return { label: "—" };
}

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  const tenant = await requireTenantContext();

  const page = Math.max(1, parseInt(params.page ?? "1", 10));
  const moduleId = params.module || undefined;
  const action = params.action || undefined;
  const from = params.from ? new Date(params.from) : undefined;
  const to = params.to ? new Date(params.to + "T23:59:59Z") : undefined;

  const { logs, actorRows } = await batchWithTenant(tenant.id, async (tx) => {
    const conditions = [eq(auditLogs.tenantId, tenant.id)];
    if (moduleId) conditions.push(eq(auditLogs.moduleId, moduleId));
    if (action) conditions.push(ilike(auditLogs.action, `%${action}%`));
    if (from) conditions.push(gte(auditLogs.createdAt, from));
    if (to) conditions.push(lte(auditLogs.createdAt, to));

    const [fetchedLogs, fetchedActors] = await Promise.all([
      tx
        .select()
        .from(auditLogs)
        .where(and(...conditions))
        .orderBy(desc(auditLogs.createdAt))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      tx
        .select({ userId: memberships.userId, name: users.name, email: users.email })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(eq(memberships.tenantId, tenant.id)),
    ]);

    return { logs: fetchedLogs, actorRows: fetchedActors };
  });

  // Resolve actor names from the batched lookup
  const actorNames = new Map<string, string>();
  for (const row of actorRows) {
    actorNames.set(row.userId, row.name || row.email);
  }

  const hasPrev = page > 1;
  const hasNext = logs.length === PAGE_SIZE;

  function pageHref(p: number) {
    const q = new URLSearchParams({ ...params, page: String(p) });
    return `?${q.toString()}`;
  }

  return (
    <div>
      <h2 className="text-lg font-medium text-foreground mb-6">Audit Logs</h2>

      <form method="GET" className="flex flex-wrap gap-3 mb-6">
        <input
          type="text"
          name="module"
          defaultValue={moduleId ?? ""}
          placeholder="Module (e.g. qk-enquiry)"
          className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring w-44"
        />
        <input
          type="text"
          name="action"
          defaultValue={action ?? ""}
          placeholder="Action keyword"
          className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring w-44"
        />
        <input
          type="date"
          name="from"
          defaultValue={params.from ?? ""}
          className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <input
          type="date"
          name="to"
          defaultValue={params.to ?? ""}
          className="border border-border bg-background text-foreground rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Filter
        </button>
        {(moduleId || action || from || to) && (
          <a
            href="/dashboard/settings/audit"
            className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground border border-border rounded-lg transition-colors"
          >
            Clear
          </a>
        )}
      </form>

      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">User</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Action</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Resource</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Module</th>
              <th className="hidden sm:table-cell text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">IP</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">When</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-muted-foreground py-12">
                  No audit events found.
                </td>
              </tr>
            )}
            {logs.map((log) => {
              const actorName = log.actorUserId
                ? actorNames.get(log.actorUserId) ?? log.actorUserId.slice(0, 8) + "…"
                : "—";
              const resource = resourceFor(log);
              return (
                <tr key={log.id} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="px-4 py-3 text-foreground font-medium">{actorName}</td>
                  <td className="px-4 py-3 text-foreground">{labelFor(log.action)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <span className="text-xs" title={resource.title}>
                      {resource.label}
                      {resource.suffix && (
                        <span className="text-muted-foreground/60"> · {resource.suffix}</span>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{log.moduleId ?? "—"}</td>
                  <td className="hidden sm:table-cell px-4 py-3 text-muted-foreground text-xs font-mono">{log.actorIp ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {(hasPrev || hasNext) && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-muted-foreground">Page {page}</span>
          <div className="flex gap-2">
            {hasPrev && (
              <a
                href={pageHref(page - 1)}
                className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
              >
                Previous
              </a>
            )}
            {hasNext && (
              <a
                href={pageHref(page + 1)}
                className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
              >
                Next
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

