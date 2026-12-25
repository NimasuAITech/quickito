import { logAuditEvent as _logAuditEvent, type AuditEvent } from "@nimasu/platform-audit";
import { getRequestContext } from "./request-context";
import { getTenantContext } from "./tenant";

export function logAuditEvent(event: AuditEvent): void {
  const { ip, ua } = getRequestContext();
  void (async () => {
    const tenant = await getTenantContext();
    if (!tenant?.activeModules.includes("audit")) return;
    _logAuditEvent({
      ...event,
      ...(ip !== null ? { actorIp: ip } : {}),
      ...(ua !== null ? { actorUa: ua } : {}),
    }).catch(console.error);
  })();
}

export { getAuditLogs, type AuditEvent } from "@nimasu/platform-audit";

