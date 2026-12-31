import ListPage from "../page";
import { requireTenantContext } from "@/lib/tenant";
import { listInvoices } from "@nimasu/qk-billing";
import { ShipmentSheet } from "@/components/ShipmentSheet";

export default async function Page() {
  const tenant = await requireTenantContext();
  const rows = await listInvoices(tenant.id);
  return (
    <>
      <ListPage {...({ searchParams: Promise.resolve({}) } as any)} />
      <ShipmentSheet kind="delivery" sources={rows.map((r) => ({ id: r.id, label: `${r.invoiceNo}${r.partyName ? ` · ${r.partyName}` : ""}` }))} />
    </>
  );
}
