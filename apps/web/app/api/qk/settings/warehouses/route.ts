import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { withTenant, qkWarehouses, qkStockLedger } from "@nimasu/qk-db";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

function isAdminRole(role: string) {
  return role === "owner" || role === "admin";
}

export const GET = withApiGuard(async () => {
  const [tenant] = await Promise.all([requireTenantContext(), requireSession()]);
  const rows = await withTenant(tenant.id, (tx) =>
    tx
      .select({
        id: qkWarehouses.id,
        code: qkWarehouses.code,
        name: qkWarehouses.name,
        location: qkWarehouses.location,
        isDefault: qkWarehouses.isDefault,
      })
      .from(qkWarehouses)
      .where(eq(qkWarehouses.tenantId, tenant.id))
      .orderBy(desc(qkWarehouses.isDefault), asc(qkWarehouses.name))
  );
  return NextResponse.json({ warehouses: rows });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);
  if (!isAdminRole(tenantUser.tenantRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    code?: string;
    name?: string;
    location?: string | null;
    isDefault?: boolean;
  };
  const code = body.code?.trim().toUpperCase();
  const name = body.name?.trim();
  if (!code || !name) {
    return NextResponse.json({ error: "Warehouse code and name are required" }, { status: 400 });
  }

  try {
    const created = await withTenant(tenant.id, async (tx) => {
      if (body.isDefault) {
        await tx
          .update(qkWarehouses)
          .set({ isDefault: false })
          .where(eq(qkWarehouses.tenantId, tenant.id));
      }
      const [row] = await tx
        .insert(qkWarehouses)
        .values({
          tenantId: tenant.id,
          code,
          name,
          location: body.location?.trim() || null,
          isDefault: Boolean(body.isDefault),
        })
        .returning({
          id: qkWarehouses.id,
          code: qkWarehouses.code,
          name: qkWarehouses.name,
          location: qkWarehouses.location,
          isDefault: qkWarehouses.isDefault,
        });
      return row;
    });

    if (created) {
      void logAuditEvent({
        tenantId: tenant.id,
        actorUserId: tenantUser.id,
        action: "warehouse:created",
        moduleId: "qk-inventory",
        resourceType: "qk_warehouse",
        resourceId: created.id,
        metadata: { code: created.code, name: created.name },
      });
    }

    return NextResponse.json({ warehouse: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create warehouse";
    const dup = msg.toLowerCase().includes("unique") || msg.toLowerCase().includes("duplicate");
    return NextResponse.json(
      { error: dup ? "A warehouse with this code already exists" : msg },
      { status: dup ? 409 : 400 }
    );
  }
});

export const PATCH = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);
  if (!isAdminRole(tenantUser.tenantRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    id?: string;
    code?: string;
    name?: string;
    location?: string | null;
    isDefault?: boolean;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Warehouse id is required" }, { status: 400 });
  }
  const code = body.code?.trim().toUpperCase();
  const name = body.name?.trim();
  if (!code || !name) {
    return NextResponse.json({ error: "Warehouse code and name are required" }, { status: 400 });
  }

  try {
    const updated = await withTenant(tenant.id, async (tx) => {
      if (body.isDefault) {
        await tx
          .update(qkWarehouses)
          .set({ isDefault: false })
          .where(and(eq(qkWarehouses.tenantId, tenant.id), ne(qkWarehouses.id, body.id!)));
      }
      const [row] = await tx
        .update(qkWarehouses)
        .set({
          code,
          name,
          location: body.location?.trim() || null,
          ...(body.isDefault !== undefined ? { isDefault: Boolean(body.isDefault) } : {}),
        })
        .where(and(eq(qkWarehouses.tenantId, tenant.id), eq(qkWarehouses.id, body.id!)))
        .returning({
          id: qkWarehouses.id,
          code: qkWarehouses.code,
          name: qkWarehouses.name,
          location: qkWarehouses.location,
          isDefault: qkWarehouses.isDefault,
        });
      return row;
    });

    if (!updated) {
      return NextResponse.json({ error: "Warehouse not found" }, { status: 404 });
    }

    void logAuditEvent({
      tenantId: tenant.id,
      actorUserId: tenantUser.id,
      action: "warehouse:updated",
      moduleId: "qk-inventory",
      resourceType: "qk_warehouse",
      resourceId: updated.id,
      metadata: { code: updated.code, name: updated.name },
    });

    return NextResponse.json({ warehouse: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update warehouse";
    const dup = msg.toLowerCase().includes("unique") || msg.toLowerCase().includes("duplicate");
    return NextResponse.json(
      { error: dup ? "A warehouse with this code already exists" : msg },
      { status: dup ? 409 : 400 }
    );
  }
});

export const DELETE = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);
  if (!isAdminRole(tenantUser.tenantRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Warehouse id is required" }, { status: 400 });
  }

  const result = await withTenant(tenant.id, async (tx) => {
    const all = await tx
      .select({ id: qkWarehouses.id })
      .from(qkWarehouses)
      .where(eq(qkWarehouses.tenantId, tenant.id));
    if (all.length <= 1) {
      return { error: "At least one warehouse must remain configured", status: 400 as const };
    }
    const used = await tx
      .select({ id: qkStockLedger.id })
      .from(qkStockLedger)
      .where(and(eq(qkStockLedger.tenantId, tenant.id), eq(qkStockLedger.warehouseId, id)))
      .limit(1);
    if (used.length > 0) {
      return { error: "Cannot delete a warehouse that has stock movements", status: 409 as const };
    }
    await tx
      .delete(qkWarehouses)
      .where(and(eq(qkWarehouses.tenantId, tenant.id), eq(qkWarehouses.id, id)));
    return { ok: true as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  }
  return NextResponse.json({ ok: true });
});
