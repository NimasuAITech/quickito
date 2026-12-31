import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { listDeliveries } from "@nimasu/qk-billing";
import { listWarehouseOptions } from "@nimasu/qk-inventory";
import { ShipmentSheet } from "@/components/ShipmentSheet";

export default async function Page() {
  const tenant = await requireTenantContext();
  const [rows, warehouses] = await Promise.all([
    listDeliveries(tenant.id),
    listWarehouseOptions(tenant.id),
  ]);
  return (
    <>
      <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <ShipmentSheet
        kind="dispatch"
        warehouses={warehouses}
        sources={rows.map((r) => ({
          id: r.id,
          label: `${r.deliveryNo}${r.partyName ? ` · ${r.partyName}` : ""}${r.soNo ? ` · ${r.soNo}` : ""}`,
        }))}
      />
    </>
  );
}
