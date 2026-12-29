import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { listDeliveries } from "@nimasu/qk-billing";
import { ShipmentSheet } from "@/components/ShipmentSheet";

export default async function Page() {
  const tenant = await requireTenantContext();
  const rows = await listDeliveries(tenant.id);
  return (
    <>
      <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <ShipmentSheet kind="dispatch" sources={rows.map((r) => ({ id: r.id, label: r.deliveryNo }))} />
    </>
  );
}
