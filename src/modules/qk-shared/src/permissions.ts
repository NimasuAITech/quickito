/**
 * Central permission function for the Quickito (manufacturing) vertical.
 *
 * All qk modules import from here — never define permissions locally.
 *
 * Usage:
 *   const allowed = can(user, "qk:quotation:create");
 *   if (!allowed) throw new Error("Forbidden");
 */

import type { QkUser, TenantUser, QkRole } from "@nimasu/types";

// ── Quickito permission actions ───────────────────────────────────────────────

export type QkAction =
  // Masters (parties, items, warehouses, company profile)
  | "qk:master:read"
  | "qk:master:manage"
  | "qk:company-profile:read"
  | "qk:company-profile:manage"
  // Enquiry & Quotation
  | "qk:enquiry:read"
  | "qk:enquiry:create"
  | "qk:enquiry:update"
  | "qk:enquiry:delete"
  | "qk:followup:manage"
  | "qk:quotation:read"
  | "qk:quotation:create"
  | "qk:quotation:update"
  | "qk:quotation:approve"
  | "qk:quotation:convert"
  // Inventory
  | "qk:inventory:read"
  | "qk:inventory:adjust"
  | "qk:inventory:transfer"
  // BoM & Process
  | "qk:bom:read"
  | "qk:bom:create"
  | "qk:bom:update"
  | "qk:bom:publish"
  | "qk:process:manage"
  // Sales Orders
  | "qk:sales-order:read"
  | "qk:sales-order:create"
  | "qk:sales-order:update"
  | "qk:sales-order:fulfill"
  // Purchase (PR / PO / approvals / GRN)
  | "qk:purchase:read"
  | "qk:purchase:create"
  | "qk:purchase:update"
  | "qk:purchase:approve"
  | "qk:purchase:receive"
  // Billing & Dispatch
  | "qk:invoice:read"
  | "qk:invoice:create"
  | "qk:invoice:update"
  | "qk:invoice:cancel"
  | "qk:dispatch:read"
  | "qk:dispatch:create"
  // GST / E-invoice compliance
  | "qk:compliance:generate-einvoice"
  | "qk:compliance:generate-eway"
  | "qk:compliance:cancel-einvoice"
  | "qk:compliance:manage-credentials"
  // Reports / analytics
  | "qk:report:view-all"
  | "qk:report:view-own"
  | "qk:report:export";

// ── Permission map per qk role ────────────────────────────────────────────────

const FACTORY_ADMIN_ACTIONS: QkAction[] = [
  "qk:master:read", "qk:master:manage",
  "qk:company-profile:read", "qk:company-profile:manage",
  "qk:enquiry:read", "qk:enquiry:create", "qk:enquiry:update", "qk:enquiry:delete", "qk:followup:manage",
  "qk:quotation:read", "qk:quotation:create", "qk:quotation:update", "qk:quotation:approve", "qk:quotation:convert",
  "qk:inventory:read", "qk:inventory:adjust", "qk:inventory:transfer",
  "qk:bom:read", "qk:bom:create", "qk:bom:update", "qk:bom:publish", "qk:process:manage",
  "qk:sales-order:read", "qk:sales-order:create", "qk:sales-order:update", "qk:sales-order:fulfill",
  "qk:purchase:read", "qk:purchase:create", "qk:purchase:update", "qk:purchase:approve", "qk:purchase:receive",
  "qk:invoice:read", "qk:invoice:create", "qk:invoice:update", "qk:invoice:cancel",
  "qk:dispatch:read", "qk:dispatch:create",
  "qk:compliance:generate-einvoice", "qk:compliance:generate-eway", "qk:compliance:cancel-einvoice", "qk:compliance:manage-credentials",
  "qk:report:view-all", "qk:report:view-own", "qk:report:export",
];

const PRODUCTION_MANAGER_ACTIONS: QkAction[] = [
  "qk:master:read",
  "qk:company-profile:read",
  "qk:enquiry:read",
  "qk:quotation:read",
  "qk:inventory:read",
  "qk:bom:read", "qk:bom:create", "qk:bom:update", "qk:bom:publish", "qk:process:manage",
  "qk:sales-order:read",
  "qk:purchase:read", "qk:purchase:approve",
  "qk:invoice:read",
  "qk:dispatch:read",
  "qk:report:view-all", "qk:report:export",
];

const SALES_ACTIONS: QkAction[] = [
  "qk:master:read", "qk:master:manage",
  "qk:company-profile:read",
  "qk:enquiry:read", "qk:enquiry:create", "qk:enquiry:update", "qk:enquiry:delete", "qk:followup:manage",
  "qk:quotation:read", "qk:quotation:create", "qk:quotation:update", "qk:quotation:convert",
  "qk:inventory:read",
  "qk:sales-order:read", "qk:sales-order:create", "qk:sales-order:update", "qk:sales-order:fulfill",
  "qk:invoice:read", "qk:invoice:create", "qk:invoice:update", "qk:invoice:cancel",
  "qk:dispatch:read",
  "qk:compliance:generate-einvoice", "qk:compliance:generate-eway", "qk:compliance:cancel-einvoice",
  "qk:report:view-own", "qk:report:export",
];

const PURCHASE_ACTIONS: QkAction[] = [
  "qk:master:read", "qk:master:manage",
  "qk:company-profile:read",
  "qk:inventory:read",
  "qk:purchase:read", "qk:purchase:create", "qk:purchase:update", "qk:purchase:receive",
  "qk:report:view-own",
];

const STORE_KEEPER_ACTIONS: QkAction[] = [
  "qk:master:read",
  "qk:inventory:read", "qk:inventory:adjust", "qk:inventory:transfer",
  "qk:sales-order:read", "qk:sales-order:fulfill",
  "qk:purchase:read", "qk:purchase:receive",
  "qk:dispatch:read", "qk:dispatch:create",
  "qk:report:view-own",
];

const QUALITY_INSPECTOR_ACTIONS: QkAction[] = [
  "qk:master:read",
  "qk:inventory:read",
  "qk:report:view-own",
];

const OPERATOR_ACTIONS: QkAction[] = [
  "qk:master:read",
  "qk:bom:read",
  "qk:inventory:read",
];

const QK_ROLE_PERMISSIONS: Record<QkRole, QkAction[]> = {
  factory_admin: FACTORY_ADMIN_ACTIONS,
  production_manager: PRODUCTION_MANAGER_ACTIONS,
  sales: SALES_ACTIONS,
  purchase: PURCHASE_ACTIONS,
  store_keeper: STORE_KEEPER_ACTIONS,
  quality_inspector: QUALITY_INSPECTOR_ACTIONS,
  operator: OPERATOR_ACTIONS,
};

// ── can() — the primary permission check ─────────────────────────────────────

export function can(user: TenantUser | QkUser, action: QkAction): boolean {
  // Platform owner / admin can do anything within their tenant.
  if (user.tenantRole === "owner" || user.tenantRole === "admin") {
    return true;
  }

  if ("qkRoles" in user && Array.isArray(user.qkRoles)) {
    for (const qkRole of user.qkRoles as QkRole[]) {
      if (QK_ROLE_PERMISSIONS[qkRole]?.includes(action)) {
        return true;
      }
    }
  }

  return false;
}

export function requireQkPermission(user: TenantUser | QkUser, action: QkAction): void {
  if (!can(user, action)) {
    throw new Error(`Forbidden: missing qk permission '${action}'`);
  }
}

export function getQkRolePermissions(role: QkRole): QkAction[] {
  return QK_ROLE_PERMISSIONS[role] ?? [];
}

