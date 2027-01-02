import { siteTheme } from "@/lib/site-theme";
import type { Metadata } from "next";
import Link from "next/link";
import { LiveCards } from "./LiveCards";
import {
  Factory,
  ClipboardList,
  Boxes,
  FileText,
  Workflow,
  Truck,
  ShieldCheck,
  BarChart3,
  Zap,
  Wrench,
  Package,
  Users,
  ArrowRight,
  Check,
} from "lucide-react";

export const metadata: Metadata = {
  icons: { icon: [{ url: "/assets/quickito-logo.svg", type: "image/svg+xml" }] },
};

// The modules Quickito ships, phase by phase (see the vertical roadmap).
const MODULES = [
  {
    icon: ClipboardList,
    title: "Enquiry & Quotation",
    description: "Capture enquiries, track the sales pipeline, log follow-ups, and generate tax-ready quotation PDFs.",
    color: "#6366f1",
    bg: "#eef2ff",
    live: true,
  },
  {
    icon: Boxes,
    title: "Inventory",
    description: "Real-time stock across warehouses with an immutable ledger, adjustments, transfers, and reorder alerts.",
    color: "#0ea5e9",
    bg: "#e0f2fe",
    live: true,
  },
  {
    icon: Workflow,
    title: "BoM & Process",
    description: "Versioned bills of materials with routing steps and live cost roll-up from your item master.",
    color: "#10b981",
    bg: "#ecfdf5",
    live: true,
  },
  {
    icon: FileText,
    title: "Sales Orders",
    description: "Convert quotations to orders and track fulfilment from confirmed through dispatch.",
    color: "#f59e0b",
    bg: "#fffbeb",
    live: true,
  },
  {
    icon: Truck,
    title: "Purchase & GRN",
    description: "Auto-drafted purchase requests, multi-level PO approvals, and goods receipt straight into stock.",
    color: "#8b5cf6",
    bg: "#f5f3ff",
    live: false,
  },
  {
    icon: ShieldCheck,
    title: "GST & E-Invoice",
    description: "IRN, signed QR, and e-way bills generated on your invoices — compliant out of the box.",
    color: "#ef4444",
    bg: "#fef2f2",
    live: false,
  },
];

// The factory roles Quickito is built around.
const ROLES = [
  { icon: Factory, label: "Factory Admin", color: "#6366f1", bg: "#eef2ff" },
  { icon: Workflow, label: "Production Mgr", color: "#10b981", bg: "#ecfdf5" },
  { icon: Users, label: "Sales", color: "#0ea5e9", bg: "#e0f2fe" },
  { icon: Package, label: "Store Keeper", color: "#f59e0b", bg: "#fffbeb" },
  { icon: ShieldCheck, label: "Quality", color: "#8b5cf6", bg: "#f5f3ff" },
  { icon: Wrench, label: "Operator", color: "#ec4899", bg: "#fce7f3" },
];

const STATS = [
  { value: "13", label: "Integrated modules" },
  { value: "100%", label: "Tenant data isolation" },
  { value: "Real-time", label: "Stock visibility" },
];

// Plans mirror the seed's plan catalogue (src/db/src/seed.ts).
const PLANS = [
  {
    name: "Starter",
    price: "₹499",
    tagline: "For small factories getting started",
    features: ["Enquiry & Quotation", "Inventory", "Sales Orders", "Embedded analytics", "Web & mobile"],
    featured: false,
  },
  {
    name: "Growth",
    price: "₹1,049",
    tagline: "For scaling factories that need the full flow",
    features: ["Everything in Starter", "BoM & Process", "Purchase & GRN", "Cross-factory analytics", "Priority support"],
    featured: true,
  },
  {
    name: "Customize",
    price: "₹2,999",
    pricePrefix: "Starts at",
    tagline: "Full AI suite tailored for your factory",
    features: [
      "Everything in Growth",
      "AI Gateway & Insights across all modules",
      "Role-based Home AI actions & recommendations",
      "AI Document & Stock Import",
      "Bring your own API key & AI credits",
    ],
    featured: false,
    note: "AI credits and API key provided separately by customer",
  },
];

export default function MarketingPage() {
  return (
    <main className={`${siteTheme} min-h-screen bg-background`}>
      {/* Nav */}
      <nav className="qk-dark border-b border-border/50 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/assets/quickito-logo.svg" alt="" className="w-7 h-7 object-contain" />
            <span className="font-semibold text-foreground">Quickito</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/signup"
              className="h-8 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium flex items-center hover:bg-primary/90 transition-colors"
            >
              Start free trial
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="qk-dark qk-band max-w-6xl mx-auto px-6 pt-24 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm font-medium text-primary mb-8">
          <Factory className="h-3.5 w-3.5" />
          Manufacturing ERP for growing factories
        </div>
        <h1 className="text-5xl sm:text-6xl font-bold tracking-tight text-foreground mb-6 leading-tight">
          Run your factory
          <br />
          on <span className="text-primary">one platform</span>
        </h1>
        <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
          From enquiry to dispatch — quotations, inventory, BoM, production,
          purchase, quality, and GST-compliant billing. Built for small and
          mid-sized Indian manufacturers.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/signup"
            className="inline-flex h-11 items-center gap-2 px-7 rounded-xl bg-primary text-primary-foreground font-medium hover:bg-primary/90 active:scale-[0.98] transition-all"
          >
            Start free trial <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span>Free 14-day trial</span>
          <span>No credit card required</span>
          <span>GST &amp; e-invoice ready</span>
        </div>

        {/* Stats */}
        <div className="mt-14 grid grid-cols-3 gap-4 max-w-2xl mx-auto">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-2xl border border-border/50 bg-card p-5">
              <div className="text-2xl sm:text-3xl font-bold text-foreground">{s.value}</div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="qk-dark qk-band mx-auto mb-16 max-w-6xl px-6 pb-16">
        <div className="rounded-3xl bg-[#12231a] p-5 text-[#f2f8f3] sm:p-8">
          <LiveCards />
        </div>
      </section>

      {/* Roles */}
      <section className="max-w-6xl mx-auto px-6 pb-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-foreground">Built for every role on the floor</h2>
          <p className="text-muted-foreground mt-1.5">Role-based access from the shop floor to the front office</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {ROLES.map((role) => (
            <div
              key={role.label}
              className="flex flex-col items-center gap-3 rounded-2xl border border-border/50 bg-card p-6 hover:shadow-soft-md hover:-translate-y-0.5 transition-all group"
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                style={{ backgroundColor: role.bg }}
              >
                <role.icon className="h-6 w-6" style={{ color: role.color }} />
              </div>
              <span className="text-sm font-medium text-foreground text-center">{role.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Modules grid */}
      <section className="qk-dark bg-brand-soft py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground">One system, every workflow</h2>
            <p className="text-muted-foreground mt-2">
              Modular by design — turn on what your factory needs, when it needs it
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((mod) => (
              <div
                key={mod.title}
                className="relative rounded-2xl border border-border/50 bg-card p-6 hover:shadow-soft-md transition-shadow group"
              >
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                    style={{ backgroundColor: mod.bg }}
                  >
                    <mod.icon className="h-5 w-5" style={{ color: mod.color }} />
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      mod.live
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {mod.live ? "Live" : "On the roadmap"}
                  </span>
                </div>
                <h3 className="font-semibold text-foreground mb-1.5">{mod.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{mod.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Quickito */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-border/50 bg-card p-6">
            <BarChart3 className="h-6 w-6 text-primary mb-3" />
            <h3 className="font-semibold text-foreground mb-1.5">Analytics in every module</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Stock value, conversion rates, reorder alerts, and throughput — each module ships its own KPIs, with a cross-factory executive view.
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-card p-6">
            <ShieldCheck className="h-6 w-6 text-primary mb-3" />
            <h3 className="font-semibold text-foreground mb-1.5">Compliant by default</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              GST-ready documents with tax breakup, HSN codes, IRN + signed QR, and e-way bills — generated straight from your invoices.
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-card p-6">
            <Zap className="h-6 w-6 text-primary mb-3" />
            <h3 className="font-semibold text-foreground mb-1.5">Web &amp; mobile</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              A full web dashboard for the office and a mobile app for the shop floor — log stock, follow-ups, and production output on the go.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-brand-soft dark:bg-card/30 py-16">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground">Simple, factory-friendly pricing</h2>
            <p className="text-muted-foreground mt-2">Start free for 14 days. Upgrade when you&apos;re ready.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl border bg-card p-8 flex flex-col ${
                  plan.featured ? "border-primary shadow-soft-md" : "border-border/50"
                }`}
              >
                {plan.featured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary text-primary-foreground px-3 py-0.5 text-xs font-medium">
                    Most popular
                  </span>
                )}
                <h3 className="font-semibold text-foreground text-lg">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{plan.tagline}</p>
                <div className="mt-5 mb-6">
                  {"pricePrefix" in plan && plan.pricePrefix && (
                    <span className="block text-xs font-medium text-muted-foreground mb-0.5">{plan.pricePrefix}</span>
                  )}
                  <span className="text-4xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-muted-foreground text-sm"> /month</span>
                </div>
                <ul className="space-y-2.5 mb-6 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {"note" in plan && plan.note && (
                  <p className="text-xs text-muted-foreground mb-4 rounded-lg bg-muted/60 px-3 py-2">
                    * {plan.note}
                  </p>
                )}
                <Link
                  href="/signup"
                  className={`inline-flex h-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                    plan.featured
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border bg-background text-foreground hover:bg-accent"
                  }`}
                >
                  Start free trial
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="rounded-2xl bg-brand-gradient p-12 text-center text-white shadow-soft-lg">
          <h2 className="text-3xl font-bold mb-3">Ready to digitise your factory?</h2>
          <p className="text-white/80 mb-8 text-lg">
            Join manufacturers running enquiry-to-dispatch on Quickito.
          </p>
          <Link
            href="/signup"
            className="inline-flex h-11 items-center px-8 rounded-xl bg-white text-primary font-semibold hover:bg-white/90 transition-colors active:scale-[0.98]"
          >
            Start your free trial
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="qk-dark border-t border-border/50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/assets/quickito-logo.svg" alt="" className="w-6 h-6 object-contain" />
            <span className="text-sm text-muted-foreground">Quickito</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Quickito. Manufacturing ERP. All rights reserved.
          </p>
        </div>
      </footer>
    </main>
  );
}

