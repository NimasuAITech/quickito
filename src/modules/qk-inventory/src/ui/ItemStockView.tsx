import Link from "next/link";
import { SectionCard } from "@nimasu/ui";
import { AIContextPanel, type ContextSignal } from "@nimasu/qk-shared/ui-kit";
import { ArrowLeft, Boxes, History } from "lucide-react";
import type { MovementRow } from "../index";

export interface ItemStockData {
  item: { id: string; code: string; name: string; reorderLevel: string | null };
  balances: { warehouseId: string; warehouseName: string; availableQty: string; reservedQty: string }[];
  movements: MovementRow[];
}

export function ItemStockView({ data }: { data: ItemStockData }) {
  const { item, balances, movements } = data;
  const totalAvailable = balances.reduce((sum, b) => sum + Number(b.availableQty), 0);
  const reorder = item.reorderLevel != null ? Number(item.reorderLevel) : null;
  const belowReorder = reorder != null && totalAvailable < reorder;
  const signals: ContextSignal[] = [
    { label: "Total available", detail: `${totalAvailable} across ${balances.length} warehouse(s)`, icon: "package", tone: "neutral" },
    { label: "Reorder level", detail: reorder != null ? String(reorder) : "Not set", icon: "alert", tone: belowReorder ? "warning" : "neutral" },
    { label: "Recent movements", detail: `${movements.length} logged`, icon: "history", tone: "neutral" },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-6 items-start">
      <div className="min-w-0 max-w-4xl">
      <div className="mb-6">
        <Link href="/dashboard/inventory" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to stock
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{item.name}</h1>
        <p className="text-muted-foreground mt-1 font-mono text-xs">{item.code}</p>
      </div>

      <SectionCard title="Balances by Warehouse" icon={Boxes} className="mb-4">
        {balances.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No stock for this item.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-4">Warehouse</th>
                <th className="py-2 pr-4 text-right">Available</th>
                <th className="py-2 pr-4 text-right">Reserved</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => (
                <tr key={b.warehouseId} className="border-b border-border/30">
                  <td className="py-2 pr-4">{b.warehouseName}</td>
                  <td className="py-2 pr-4 text-right tabular-nums font-medium">{Number(b.availableQty)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums text-muted-foreground">{Number(b.reservedQty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      <SectionCard title="Recent Movements" icon={History}>
        {movements.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No movements.</p>
        ) : (
          <ul className="space-y-1.5">
            {movements.map((m) => (
              <li key={m.id} className="flex items-center justify-between text-sm border-b border-border/30 pb-1.5">
                <span className="text-muted-foreground">
                  {new Date(m.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {m.warehouseName} · <span className="capitalize">{m.movementType}</span>
                  {m.reasonCode ? ` · ${m.reasonCode}` : ""}
                </span>
                <span className={`tabular-nums font-medium ${Number(m.quantityChange) < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                  {Number(m.quantityChange) > 0 ? "+" : ""}{Number(m.quantityChange)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      </div>

      <aside className="xl:sticky xl:top-2">
        <AIContextPanel
          recordType="inventory_item"
          recordLabel={item.code}
          record={{ id: item.id, code: item.code, name: item.name, totalAvailable, reorderLevel: item.reorderLevel, warehouses: balances.length }}
          signals={signals}
        />
      </aside>
    </div>
  );
}

