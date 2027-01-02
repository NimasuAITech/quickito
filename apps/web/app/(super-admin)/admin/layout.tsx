import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/platform-admin";
import Link from "next/link";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePlatformAdmin().catch(() => notFound());

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-14 border-b border-border bg-card px-6 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/admin/tenants" className="font-bold text-sm tracking-tight flex items-center gap-2">
            <img src="/assets/quickito-logo.svg" alt="" className="w-6 h-6 object-contain" />
            Quickito Platform Admin
          </Link>
          <nav className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/admin/tenants" className="text-muted-foreground hover:text-foreground">
              Tenants &amp; Subscriptions
            </Link>
            <Link href="/admin/pricing" className="text-muted-foreground hover:text-foreground">
              Module Pricing
            </Link>
          </nav>
        </div>
        <Link href="/dashboard" className="text-xs font-semibold text-primary hover:underline">
          ← Back to App
        </Link>
      </header>
      <main className="p-6 max-w-6xl mx-auto">{children}</main>
    </div>
  );
}
