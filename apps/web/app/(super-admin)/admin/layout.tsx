import Link from "next/link";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-14 border-b border-border bg-card px-6 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/admin/tenants" className="font-bold text-sm tracking-tight flex items-center gap-2">
            <span className="qk-brand-mark w-6 h-6 rounded-md grid place-items-center text-white text-xs">
              Q
            </span>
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
