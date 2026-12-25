import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { listOpenFollowups } from "@nimasu/qk-enquiry";
import { FollowupInboxView } from "@nimasu/qk-enquiry/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:enquiry:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to follow-ups.</div>;
  const followups = await listOpenFollowups(tenant.id);
  return <FollowupInboxView followups={followups} canManage={can(qkUser, "qk:followup:manage")} />;
}

