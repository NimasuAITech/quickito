"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";

// Friendly labels for known route segments. Segments not listed fall back to
// a title-cased version; UUID-like segments render as "Detail".
const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Home",
  people: "People",
  students: "Students",
  teachers: "Teachers",
  classes: "Classes",
  guardians: "Guardians",
  courses: "Courses",
  assignments: "Assignments",
  assessments: "Assessments",
  reports: "Reports",
  messaging: "Messaging",
  live: "Live",
  modules: "Modules",
  settings: "Settings",
  branding: "Branding",
  members: "Members",
  billing: "Billing",
  audit: "Audit",
  profile: "Profile",
  new: "New",
  edit: "Edit",
  learn: "Learn",
  announcements: "Announcements",
  // Quickito routes
  enquiries: "Inquiries",
  quotations: "Quotations",
  followups: "Follow-ups",
  "sales-orders": "Sales orders",
  inventory: "Inventory",
  movements: "Movements",
  bom: "Bill of materials",
  processes: "Processes",
  resources: "Machines & tools",
  purchase: "Purchase",
  requests: "Requests",
  orders: "Orders",
  approvals: "Approvals",
  grn: "Goods receipt",
  import: "Import",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function labelFor(segment: string): string {
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  if (UUID_RE.test(segment)) return "Detail";
  return segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " ");
}

export function Breadcrumbs({ variant = "block" }: { variant?: "block" | "inline" }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  // Nothing meaningful to show on the bare /dashboard route.
  if (segments.length <= 1) return null;

  const crumbs = segments.map((segment, i) => ({
    label: labelFor(segment),
    href: "/" + segments.slice(0, i + 1).join("/"),
    isLast: i === segments.length - 1,
  }));

  return (
    <nav aria-label="Breadcrumb" className={variant === "block" ? "mb-4" : undefined}>
      <ol className="flex items-center gap-1 text-[10.5px] text-[#7a8580] dark:text-muted-foreground">
        {crumbs.map((crumb) => (
          <li key={crumb.href} className="flex items-center gap-1">
            {crumb.isLast ? (
              <span className="font-semibold text-[#46514c] dark:text-foreground">{crumb.label}</span>
            ) : (
              <>
                <Link
                  href={crumb.href}
                  className={cn("hover:text-foreground transition-colors")}
                >
                  {crumb.label}
                </Link>
                <ChevronRight className="h-3 w-3 opacity-60" />
              </>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

