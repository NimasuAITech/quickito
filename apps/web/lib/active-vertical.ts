// The active vertical wiring for this repo's apps/web: module aggregator, vertical
// user resolver, settings tabs, and nav gating. This repo owns apps/web outright and
// imports its own vertical packages directly.
import { quickitoVerticalModules } from "@nimasu/quickito";
import { can, toQkUser } from "@nimasu/qk-shared";
import type { QkAction } from "@nimasu/qk-shared";
import type { NavItem, TenantUser, EduUser, QkUser } from "@nimasu/types";

export const ACTIVE_VERTICAL = "quickito";

export const activeVerticalModules = quickitoVerticalModules;

// Client-safe (no server/DB imports) — defined in its own module so client
// components can import it without dragging qk-db/postgres into the bundle.
export { verticalSettingsTabs } from "./vertical-settings-tabs";

export async function resolveVerticalUsers(
  tenantUser: TenantUser,
  tenantId: string
): Promise<{ eduUser: EduUser; qkUser: QkUser }> {
  const qkUser = await toQkUser(tenantUser, tenantId);
  return { eduUser: { ...tenantUser, eduRoles: [] }, qkUser };
}

const NAV_PERMISSION: Record<string, QkAction[]> = {
  enquiries: ["qk:enquiry:read"],
  quotations: ["qk:quotation:read"],
  followups: ["qk:enquiry:read"],
  inventory: ["qk:inventory:read"],
  movements: ["qk:inventory:read"],
  bom: ["qk:bom:read"],
  processes: ["qk:process:manage"],
  resources: ["qk:process:manage"],
  "sales-orders": ["qk:sales-order:read"],
  "purchase-requests": ["qk:purchase:read"],
  "purchase-orders": ["qk:purchase:read"],
  approvals: ["qk:purchase:approve"],
  grn: ["qk:purchase:receive"],
};

export function filterNavItems(
  navItems: NavItem[],
  ctx: { tenantUser: TenantUser; eduUser: EduUser; qkUser: QkUser }
): { navItems: NavItem[]; readOnlyModules: string[] } {
  const isPlatformAdmin =
    ctx.tenantUser.tenantRole === "owner" || ctx.tenantUser.tenantRole === "admin";
  const filtered = navItems.filter((item) => {
    const perms = NAV_PERMISSION[item.id];
    if (!perms) return true;
    if (isPlatformAdmin) return true;
    return perms.some((p) => can(ctx.qkUser, p));
  });
  return { navItems: filtered, readOnlyModules: [] };
}

// Sidebar category grouping lives in a client-safe module (no server/DB imports)
// so client components can use it without dragging drizzle into the bundle.
export {
  type NavSection,
  type NavSectionGroup,
  NAV_SECTION_LABELS,
  NAV_GROUPS,
  groupNavItems,
} from "./nav-groups";

