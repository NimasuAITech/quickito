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
                    "py-2.5 bg-muted/80 dark:bg-muted/60 border-b border-border px-3 text-[12px] font-bold uppercase tracking-[0.065em] text-muted-foreground whitespace-nowrap",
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
                      "group border-b border-border/60 transition-colors duration-150",
                      clickable && "cursor-pointer hover:bg-[hsl(var(--brand-soft-hsl))] dark:hover:bg-accent/50",
                      !clickable && "hover:bg-[hsl(var(--brand-soft-hsl))]/70 dark:hover:bg-accent/30",
                      isSelected && "bg-[hsl(var(--brand-soft-hsl))] dark:bg-accent/60"
                    )}
                  >
                    {columns.map((c, ci) => (
                      <td
                        key={c.key}
                        className={cn(
                          "h-[49px] px-3 text-[14px] text-muted-foreground whitespace-nowrap transition-colors [&_strong]:text-foreground [&_strong]:font-bold",
                          ci === 0 && "font-bold text-foreground",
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

      {rows.length > 0 && (
        <div className="min-h-[45px] py-1.5 flex flex-wrap items-center justify-between gap-2 px-4 text-[14px] text-muted-foreground border-t border-border/70">
          <span>
            Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length} records
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="h-7 min-w-7 rounded-[4px] border border-border bg-card px-2.5 text-[12px] font-medium text-foreground disabled:text-muted-foreground disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[hsl(var(--brand-soft-hsl))] dark:hover:bg-accent transition-colors"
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
                  "h-7 min-w-7 rounded-[4px] border px-2 text-[12px] font-semibold transition-colors",
                  p === safePage
                    ? "bg-[hsl(var(--brand-soft-hsl))] text-primary border-primary/30"
                    : "border-border bg-card text-foreground hover:bg-[hsl(var(--brand-soft-hsl))] dark:hover:bg-accent"
                )}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="h-7 min-w-7 rounded-[4px] border border-border bg-card px-2.5 text-[12px] font-medium text-foreground disabled:text-muted-foreground disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[hsl(var(--brand-soft-hsl))] dark:hover:bg-accent transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

