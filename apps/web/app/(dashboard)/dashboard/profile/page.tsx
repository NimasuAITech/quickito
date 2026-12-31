import { requireTenantContext } from "../../../../lib/tenant";
import { requireSession } from "../../../../lib/session";
import { db } from "@/lib/active-db";
import { memberships } from "@/lib/active-db";
import { eq, and } from "drizzle-orm";
import { User, Mail, Shield, Calendar } from "lucide-react";

export default async function ProfilePage() {
  const tenant = await requireTenantContext();
  const { tenantUser, qkUser } = await requireSession();

  const membership = await db.query.memberships.findFirst({
    where: and(
      eq(memberships.tenantId, tenant.id),
      eq(memberships.userId, tenantUser.id)
    ),
  });

  const initials = tenantUser.name
    ? tenantUser.name.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
    : tenantUser.email.slice(0, 2).toUpperCase();

  const roleLabels: Record<string, string> = {
    factory_admin: "Factory Admin",
    sales_executive: "Sales Executive",
    inventory_manager: "Inventory Manager",
    production_planner: "Production Planner",
    purchase_officer: "Purchase Officer",
    billing_clerk: "Billing Clerk",
    viewer: "Viewer",
  };
  const firstQkRole = qkUser?.qkRoles?.[0];
  const primaryRole = firstQkRole
    ? (roleLabels[firstQkRole] ?? firstQkRole.replace(/_/g, " "))
    : membership?.role
      ? membership.role.charAt(0).toUpperCase() + membership.role.slice(1)
      : "Member";

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-foreground mb-6">My Profile</h1>

      <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 px-6 py-8 flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary shrink-0">
            {initials}
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">{tenantUser.name || "—"}</h2>
            <p className="text-sm text-muted-foreground">{tenantUser.email}</p>
            <span className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
              {primaryRole}
            </span>
          </div>
        </div>

        <div className="divide-y divide-border/50">
          <div className="flex items-center gap-4 px-6 py-4">
            <User className="h-4 w-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Full name</p>
              <p className="text-sm text-foreground">{tenantUser.name || "Not set"}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-6 py-4">
            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Email address</p>
              <p className="text-sm text-foreground">{tenantUser.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-6 py-4">
            <Shield className="h-4 w-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Tenant role</p>
              <p className="text-sm text-foreground capitalize">{membership?.role ?? tenantUser.tenantRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-6 py-4">
            <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Member since</p>
              <p className="text-sm text-foreground">
                {membership?.joinedAt
                  ? new Date(membership.joinedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
                  : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

