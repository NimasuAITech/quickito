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

  // Build a compact window of page numbers (up to 5) around safePage.
  const pageNumbers: number[] = [];
  const windowStart = Math.max(1, Math.min(safePage - 2, totalPages - 4));
  const windowEnd = Math.min(totalPages, windowStart + 4);
  for (let p = windowStart; p <= windowEnd; p++) pageNumbers.push(p);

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
                    "h-9 bg-[#eff6f3]/75 dark:bg-muted/60 border-b border-[#183e32]/[0.12] dark:border-border px-3 text-[9.5px] font-bold uppercase tracking-[0.065em] text-[#6a7b75] dark:text-muted-foreground whitespace-nowrap",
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
                <td colSpan={columns.length} className="py-12 text-center text-xs text-muted-foreground">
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
                      "group border-b border-[#183e32]/[0.075] dark:border-border/60 transition-colors duration-150",
                      clickable && "cursor-pointer hover:bg-[#e8f8f1]/70 dark:hover:bg-accent/40",
                      !clickable && "hover:bg-[#e8f8f1]/45 dark:hover:bg-accent/25",
                      isSelected && "bg-[#e8f8f1]/75 dark:bg-accent/50"
                    )}
                  >
                    {columns.map((c, ci) => (
                      <td
                        key={c.key}
                        className={cn(
                          "h-[49px] px-3 text-[11.5px] text-[#59645f] dark:text-foreground/80 whitespace-nowrap transition-colors",
                          ci === 0 && "font-semibold text-[#24302b] dark:text-foreground",
                          c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left",
                          isSelected && ci === 0 && "shadow-[inset_2px_0_#09a47b]",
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

      {rows.length > 0 && (
        <div className="h-[43px] flex items-center justify-between px-4 text-[10.5px] text-[#7d8883] dark:text-muted-foreground border-t border-[#183e32]/[0.08] dark:border-border">
          <span>
            Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length} records
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="h-[25px] min-w-[25px] rounded-[4px] border border-[#dde3e0] dark:border-border bg-white dark:bg-background px-2 text-[10px] font-medium text-[#64706a] dark:text-foreground/80 disabled:text-[#afb6b2] disabled:opacity-70 disabled:cursor-not-allowed hover:bg-[#f7f9f8] dark:hover:bg-accent transition-colors"
            >
              Previous
            </button>
            {pageNumbers.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                aria-current={p === safePage ? "page" : undefined}
                className={cn(
                  "h-[25px] min-w-[25px] rounded-[4px] border px-1.5 text-[10px] font-semibold transition-colors",
                  p === safePage
                    ? "bg-[#e4f8f0] dark:bg-emerald-500/20 text-[#08775b] dark:text-emerald-300 border-[#b7daca] dark:border-emerald-500/40"
                    : "border-[#dde3e0] dark:border-border bg-white dark:bg-background text-[#64706a] dark:text-foreground/80 hover:bg-[#f7f9f8] dark:hover:bg-accent"
                )}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="h-[25px] min-w-[25px] rounded-[4px] border border-[#dde3e0] dark:border-border bg-white dark:bg-background px-2 text-[10px] font-medium text-[#64706a] dark:text-foreground/80 disabled:text-[#afb6b2] disabled:opacity-70 disabled:cursor-not-allowed hover:bg-[#f7f9f8] dark:hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

