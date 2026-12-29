import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { withTenant, qkSupportTickets } from "@nimasu/qk-db";
import { eq, desc, like } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const [tenant] = await Promise.all([requireTenantContext(), requireSession()]);

  const rows = await withTenant(tenant.id, async (tx) =>
    tx
      .select()
      .from(qkSupportTickets)
      .where(eq(qkSupportTickets.tenantId, tenant.id))
      .orderBy(desc(qkSupportTickets.createdAt))
      .limit(50)
  );

  return NextResponse.json({ data: rows });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  const body = (await req.json()) as {
    screen?: string;
    subject?: string;
    details?: string;
    screenshotData?: string | null;
  };

  const screen = body.screen?.trim() || "/dashboard";
  const subject = body.subject?.trim();
  const details = body.details?.trim();

  if (!subject || !details) {
    return NextResponse.json(
      { error: "Subject and incident details are required" },
      { status: 400 }
    );
  }

  const screenshotData =
    body.screenshotData && body.screenshotData.startsWith("data:image/")
      ? body.screenshotData.slice(0, 2_000_000)
      : null;

  const ticket = await withTenant(tenant.id, async (tx) => {
    const year = new Date().getFullYear();
    const prefix = `TKT-${year}-`;
    const latest = await tx
      .select({ no: qkSupportTickets.ticketNo })
      .from(qkSupportTickets)
      .where(like(qkSupportTickets.ticketNo, `${prefix}%`))
      .orderBy(desc(qkSupportTickets.ticketNo))
      .limit(1);
    const seq = latest[0]?.no ? Number(latest[0].no.split("-")[2]) : 0;
    const ticketNo = `${prefix}${String((Number.isFinite(seq) ? seq : 0) + 1).padStart(3, "0")}`;

    const [created] = await tx
      .insert(qkSupportTickets)
      .values({
        tenantId: tenant.id,
        ticketNo,
        userId: tenantUser.id,
        userName: tenantUser.name,
        userEmail: tenantUser.email,
        screen,
        subject,
        details,
        screenshotData,
      })
      .returning();
    return created;
  });

  void logAuditEvent({
    tenantId: tenant.id,
    actorUserId: tenantUser.id,
    action: "support:ticket_created",
    moduleId: "support",
    resourceType: "support_ticket",
    resourceId: ticket?.id ?? "",
    metadata: { ticketNo: ticket?.ticketNo, screen },
  });

  return NextResponse.json({ data: ticket }, { status: 201 });
});
