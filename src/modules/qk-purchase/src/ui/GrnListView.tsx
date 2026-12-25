"use client";

import { SectionCard } from "@nimasu/ui";
import { PackageCheck } from "lucide-react";
import { GrnForm, type ReceivablePo } from "./GrnForm";
import type { WarehouseOption } from "../index";

export interface GrnRow {
  id: string;
  grnNo: string;
  poNo: string | null;
  supplierName: string | null;
  warehouseName: string;
  receivedAt: Date | string;
  supplierInvoiceNo: string | null;
}

function fmtDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function GrnListView({
  grns,
  receivablePos,
  warehouses,
  canReceive,
}: {
  grns: GrnRow[];
  receivablePos: ReceivablePo[];
  warehouses: WarehouseOption[];
  canReceive: boolean;
}) {
  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary mb-1"><PackageCheck className="h-3.5 w-3.5" /> Engineering & Supply</div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Goods receipt</h1>
          <p className="text-muted-foreground mt-1 text-sm">Receive against approved POs — posts straight into stock.</p>
        </div>
        {canReceive && <GrnForm pos={receivablePos} warehouses={warehouses} />}
      </div>

      <SectionCard title={`Receipts (${grns.length})`} icon={PackageCheck}>
        {grns.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No goods receipts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="py-2 pr-4 font-medium">GRN No.</th>
                  <th className="py-2 pr-4 font-medium">PO</th>
                  <th className="py-2 pr-4 font-medium">Supplier</th>
                  <th className="py-2 pr-4 font-medium">Warehouse</th>
                  <th className="py-2 pr-4 font-medium">Invoice</th>
                  <th className="py-2 pr-4 font-medium">Received</th>
                </tr>
              </thead>
              <tbody>
                {grns.map((g) => (
                  <tr key={g.id} className="border-b border-border/60 hover:bg-accent/40">
                    <td className="py-2.5 pr-4 font-mono text-xs">{g.grnNo}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">{g.poNo ?? "—"}</td>
                    <td className="py-2.5 pr-4 truncate max-w-[14rem]">{g.supplierName ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{g.warehouseName}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{g.supplierInvoiceNo ?? "—"}</td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{fmtDate(g.receivedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

