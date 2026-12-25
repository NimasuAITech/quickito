import { describe, it, expect } from "vitest";
import { can, getQkRolePermissions } from "../src/permissions";
import type { QkUser, TenantUser } from "@nimasu/types";

function tenantUser(partial: Partial<TenantUser> = {}): TenantUser {
  return {
    id: "u1",
    email: "u@example.com",
    name: "U",
    avatarUrl: null,
    tenantRole: "member",
    ...partial,
  };
}

function qkUser(roles: QkUser["qkRoles"], partial: Partial<TenantUser> = {}): QkUser {
  return { ...tenantUser(partial), qkRoles: roles };
}

describe("quickito can()", () => {
  it("owner/admin can do anything", () => {
    expect(can(tenantUser({ tenantRole: "owner" }), "qk:quotation:approve")).toBe(true);
    expect(can(tenantUser({ tenantRole: "admin" }), "qk:inventory:adjust")).toBe(true);
  });

  it("plain member with no qk role is denied", () => {
    expect(can(tenantUser(), "qk:quotation:create")).toBe(false);
  });

  it("sales can create quotations but not adjust stock", () => {
    const u = qkUser(["sales"]);
    expect(can(u, "qk:quotation:create")).toBe(true);
    expect(can(u, "qk:inventory:adjust")).toBe(false);
  });

  it("store_keeper can adjust stock but not create quotations", () => {
    const u = qkUser(["store_keeper"]);
    expect(can(u, "qk:inventory:adjust")).toBe(true);
    expect(can(u, "qk:quotation:create")).toBe(false);
  });

  it("factory_admin has the full action set", () => {
    const u = qkUser(["factory_admin"]);
    expect(can(u, "qk:company-profile:manage")).toBe(true);
    expect(can(u, "qk:bom:publish")).toBe(true);
    expect(can(u, "qk:report:view-all")).toBe(true);
  });

  it("multiple roles union their permissions", () => {
    const u = qkUser(["operator", "store_keeper"]);
    expect(can(u, "qk:inventory:transfer")).toBe(true);
    expect(can(u, "qk:bom:read")).toBe(true);
  });

  it("getQkRolePermissions returns a non-empty list per role", () => {
    for (const role of ["factory_admin", "production_manager", "sales", "purchase", "store_keeper", "quality_inspector", "operator"] as const) {
      expect(getQkRolePermissions(role).length).toBeGreaterThan(0);
    }
  });
});

