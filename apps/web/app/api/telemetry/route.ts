import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@nimasu/auth/server";
import { logAuditEvent } from "@/lib/audit";
import { requireTenantContext } from "../../../lib/tenant";

interface TelemetryEvent {
  action: string;
  moduleId?: string;
  metadata?: Record<string, unknown>;
}

export async function POST(req: Request) {
  try {
    const [tenant, session, body] = await Promise.all([
      requireTenantContext(),
      auth.api.getSession({ headers: await headers() }),
      req.json() as Promise<{ events: TelemetryEvent[] }>,
    ]);

    const events: TelemetryEvent[] = Array.isArray(body?.events)
      ? body.events.slice(0, 20)
      : [];

    if (events.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const userId = session?.user?.id;

    for (const event of events) {
      if (typeof event.action !== "string" || !event.action.startsWith("telemetry:")) continue;
      void logAuditEvent({
        tenantId: tenant.id,
        action: event.action,
        metadata: event.metadata ?? {},
        ...(userId !== undefined ? { actorUserId: userId } : {}),
        ...(event.moduleId !== undefined ? { moduleId: event.moduleId } : {}),
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    // Telemetry must never error-out the client
    return NextResponse.json({ ok: true });
  }
}

