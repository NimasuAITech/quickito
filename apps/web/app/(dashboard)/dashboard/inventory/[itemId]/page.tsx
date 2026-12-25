import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { can } from "@nimasu/qk-shared";
import { getItemStock } from "@nimasu/qk-inventory";
import { ItemStockView } from "@nimasu/qk-inventory/ui";
import { notFound } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  const tenant = await requireTenantContext();
  const { qkUser } = await requireSession();
  if (!can(qkUser, "qk:inventory:read"))
    return <div className="max-w-2xl text-sm text-muted-foreground">You don&apos;t have access to inventory.</div>;

  const data = await getItemStock(tenant.id, itemId);
  if (!data) notFound();

  return (
    <ItemStockView
      data={{
        item: {
          id: data.item.id,
          code: data.item.code,
          name: data.item.name,
          reorderLevel: data.item.reorderLevel,
        },
        balances: data.balances,
        movements: data.movements,
      }}
    />
  );
}

