"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@nimasu/ui";
import type { NavItem } from "@nimasu/types";
import { groupNavItems } from "../../lib/nav-groups";
import type { SearchResult } from "../../app/api/qk/search/route";

const KIND_LABEL: Record<string, string> = {
  enquiry: "Enquiries",
  quotation: "Quotations",
  sales_order: "Sales Orders",
  invoice: "Invoices",
  party: "Customers & Suppliers",
  item: "Items",
};

export function CommandPalette({
  navItems,
  open,
  onOpenChange,
}: {
  navItems: NavItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/qk/search?q=${encodeURIComponent(q.trim())}`);
      if (res.ok) {
        const data = (await res.json()) as { results: SearchResult[] };
        setResults(data.results);
      }
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void search(query), 250);
    return () => clearTimeout(t);
  }, [query, search]);

  // Reset results when closed
  useEffect(() => {
    if (!open) { setQuery(""); setResults([]); }
  }, [open]);

  const groups = groupNavItems(navItems);

  // Group data results by kind
  const dataGroups = Object.entries(
    results.reduce<Record<string, SearchResult[]>>((acc, r) => {
      const key = KIND_LABEL[r.kind] ?? r.kind;
      (acc[key] ??= []).push(r);
      return acc;
    }, {})
  );

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search orders, parts, customers…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {query.trim().length >= 2 ? (
          <>
            {searching && (
              <CommandEmpty>Searching…</CommandEmpty>
            )}
            {!searching && results.length === 0 && (
              <CommandEmpty>No results found.</CommandEmpty>
            )}
            {dataGroups.map(([groupLabel, items]) => (
              <CommandGroup key={groupLabel} heading={groupLabel}>
                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${item.label} ${item.sub ?? ""}`}
                    onSelect={() => go(item.href)}
                  >
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.sub && (
                      <span className="text-xs text-muted-foreground ml-2 shrink-0">{item.sub}</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </>
        ) : (
          <>
            <CommandEmpty>Type to search orders, parts, customers…</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.section} heading={group.label}>
                {group.items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${group.label} ${item.label}`}
                    onSelect={() => go(item.href)}
                  >
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

