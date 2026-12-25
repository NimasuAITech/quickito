"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@nimasu/ui";

export interface Column<Row> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  /** Custom cell renderer; defaults to String(row[key]). */
  render?: (row: Row) => React.ReactNode;
  className?: string;
}

/**
 * Generic client-side paginated table. Reference `.data-section`/table styling:
 * uppercase headers, hover + selectable rows, footer pager. Horizontally
 * scrollable within its card on small screens.
 */
export function DataTable<Row>({
  columns,
  rows,
  pageSize = 10,
  emptyText = "No records found.",
  getRowKey,
  getRowHref,
  onRowClick,
  selectedKey,
}: {
  columns: Column<Row>[];
  rows: Row[];
  pageSize?: number;
  emptyText?: string;
  getRowKey: (row: Row, index: number) => string;
  getRowHref?: (row: Row) => string | undefined;
  onRowClick?: (row: Row) => void;
  selectedKey?: string;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);

  function handleRow(row: Row) {
    const href = getRowHref?.(row);
    if (href) router.push(href);
    else onRowClick?.(row);
  }

  const clickable = Boolean(getRowHref || onRowClick);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={cn(
                    "h-9 bg-muted/60 border-b border-border px-3 text-[9px] font-bold uppercase tracking-wide text-muted-foreground whitespace-nowrap",
                    c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-10 text-center text-sm text-muted-foreground">
                  {emptyText}
                </td>
              </tr>
            ) : (
              pageRows.map((row, i) => {
                const key = getRowKey(row, start + i);
                const isSelected = selectedKey != null && key === selectedKey;
                return (
                  <tr
                    key={key}
                    onClick={() => clickable && handleRow(row)}
                    className={cn(
                      "border-b border-border/60 transition-colors",
                      clickable && "cursor-pointer hover:bg-accent/40",
                      isSelected && "bg-accent/50"
                    )}
                  >
                    {columns.map((c, ci) => (
                      <td
                        key={c.key}
                        className={cn(
                          "h-12 px-3 text-xs text-foreground/80 whitespace-nowrap",
                          c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left",
                          isSelected && ci === 0 && "shadow-[inset_2px_0_hsl(var(--primary))]",
                          c.className
                        )}
                      >
                        {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {rows.length > pageSize && (
        <div className="flex items-center justify-between px-3 py-2.5 text-[11px] text-muted-foreground border-t border-border">
          <span>
            Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="h-7 min-w-[28px] rounded-md border border-border bg-background px-2 disabled:opacity-40 hover:bg-accent transition-colors"
            >
              Prev
            </button>
            <span className="h-7 min-w-[28px] rounded-md border border-primary/40 bg-primary/10 text-primary grid place-items-center px-2 font-semibold">
              {safePage}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="h-7 min-w-[28px] rounded-md border border-border bg-background px-2 disabled:opacity-40 hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

