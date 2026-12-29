// Sidebar category grouping — a CLIENT-SAFE module with no server/DB imports.
// The platform NavItem type has no section field (external package we don't
// edit), so grouping is defined here, keyed by nav id. Both the server-side
// active-vertical shim and client components (sidebar, command palette) import
// from here. Keep this file free of any `@nimasu/qk-*` runtime imports so it
// never drags server-only code (drizzle/node:crypto) into the client bundle.
import type { NavItem } from "@nimasu/types";

export type NavSection =
  | "COMMERCIAL"
  | "BILLING_DISPATCH"
  | "ENGINEERING_SUPPLY"
  | "PRODUCTION_CONTROL"
  | "OPERATIONS_INTELLIGENCE";

// Display order of the sections top-to-bottom in the sidebar.
const SECTION_ORDER: NavSection[] = [
  "COMMERCIAL",
  "BILLING_DISPATCH",
  "ENGINEERING_SUPPLY",
  "PRODUCTION_CONTROL",
  "OPERATIONS_INTELLIGENCE",
];

export const NAV_SECTION_LABELS: Record<NavSection, string> = {
  COMMERCIAL: "Commercial",
  BILLING_DISPATCH: "Billing & Dispatch",
  ENGINEERING_SUPPLY: "Engineering & Supply",
  PRODUCTION_CONTROL: "Production & Control",
  OPERATIONS_INTELLIGENCE: "Operations & Intelligence",
};

export const NAV_GROUPS: Record<string, { section: NavSection; order: number; subMenu?: string }> = {
  // Commercial
  enquiries: { section: "COMMERCIAL", order: 1 },
  quotations: { section: "COMMERCIAL", order: 2 },
  followups: { section: "COMMERCIAL", order: 3 },
  "sales-orders": { section: "COMMERCIAL", order: 4 },
  // Billing & Dispatch
  invoices: { section: "BILLING_DISPATCH", order: 1 },
  deliveries: { section: "BILLING_DISPATCH", order: 2 },
  dispatches: { section: "BILLING_DISPATCH", order: 3 },
  // Engineering & Supply
  bom: { section: "ENGINEERING_SUPPLY", order: 1 },
  processes: { section: "ENGINEERING_SUPPLY", order: 2 },
  resources: { section: "ENGINEERING_SUPPLY", order: 3 },
  "purchase-requests": { section: "ENGINEERING_SUPPLY", order: 4 },
  "purchase-orders": { section: "ENGINEERING_SUPPLY", order: 5 },
  approvals: { section: "ENGINEERING_SUPPLY", order: 6 },
  grn: { section: "ENGINEERING_SUPPLY", order: 7 },
  // Production & Control
  inventory: { section: "PRODUCTION_CONTROL", order: 1 },
  movements: { section: "PRODUCTION_CONTROL", order: 2 },
  // Operations & Intelligence (platform items live here)
  dashboard: { section: "OPERATIONS_INTELLIGENCE", order: 0 },
  settings: { section: "OPERATIONS_INTELLIGENCE", order: 98 },
  modules: { section: "OPERATIONS_INTELLIGENCE", order: 99 },
};

export interface NavSectionGroup {
  section: NavSection;
  label: string;
  items: NavItem[];
}

// Buckets nav items into their section (ungrouped ids fall into Operations &
// Intelligence), sorts within a section by `order`, and drops empty sections.
export function groupNavItems(navItems: NavItem[]): NavSectionGroup[] {
  const buckets = new Map<NavSection, { item: NavItem; order: number }[]>();
  for (const item of navItems) {
    const cfg = NAV_GROUPS[item.id];
    const section = cfg?.section ?? "OPERATIONS_INTELLIGENCE";
    const order = cfg?.order ?? 50;
    const list = buckets.get(section) ?? [];
    list.push({ item, order });
    buckets.set(section, list);
  }
  return SECTION_ORDER.flatMap((section) => {
    const list = buckets.get(section);
    if (!list || list.length === 0) return [];
    list.sort((a, b) => a.order - b.order);
    return [{ section, label: NAV_SECTION_LABELS[section], items: list.map((l) => l.item) }];
  });
}

