import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import {
  listCatalogItems,
  listUomOptions,
  createInventoryItem,
  type CreateInventoryItemInput,
} from "@nimasu/qk-inventory";
import { logAuditEvent } from "@/lib/audit";
import { withApiGuard } from "@/lib/api-handler";

export const GET = withApiGuard(async () => {
  const tenant = await requireTenantContext();
  await requireSession();
  const [items, uoms] = await Promise.all([
    listCatalogItems(tenant.id),
    listUomOptions(tenant.id),
  ]);
  return NextResponse.json({ items, uoms });
});

export const POST = withApiGuard(async (req: NextRequest) => {
  const [tenant, { tenantUser, qkUser }] = await Promise.all([
    requireTenantContext(),
    requireSession(),
  ]);

  if (!can(qkUser, "qk:inventory:adjust")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as Partial<CreateInventoryItemInput>;
  if (!body.code?.trim() || !body.name?.trim()) {
    return NextResponse.json(
      { error: "SKU code and item name are required" },
      { status: 400 }
    );
  }

  try {
    const item = await createInventoryItem(tenant.id, tenantUser.id, {
      code: body.code,
      name: body.name,
      type: body.type ?? "finished_good",
      uomCode: body.uomCode ?? "PCS",
      ...(body.hsn ? { hsn: body.hsn } : {}),
      gstRate: body.gstRate ?? null,
      standardCost: body.standardCost ?? null,
      sellingPrice: body.sellingPrice ?? null,
      reorderLevel: body.reorderLevel ?? null,
      openingQty: body.openingQty ?? null,
      warehouseId: body.warehouseId ?? null,
      note: body.note ?? null,
    });

    if (item) {
      void logAuditEvent({
        tenantId: tenant.id,
        actorUserId: tenantUser.id,
        action: "inventory:item_created",
        moduleId: "qk-inventory",
        resourceType: "qk_item",
        resourceId: item.id,
        metadata: { code: item.code, name: item.name, type: item.type },
      });
    }

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create item";
    const status = msg.toLowerCase().includes("unique") || msg.toLowerCase().includes("duplicate") ? 409 : 400;
    return NextResponse.json(
      { error: status === 409 ? "An item with this SKU code already exists" : msg },
      { status }
    );
  }
});
