"use client";

import Link from "next/link";
import type { TenantContext } from "@nimasu/types";
import type { LandingConfig } from "@nimasu/platform-landing-page";
import type { BrandingConfig } from "@nimasu/platform-branding";

interface Props {
  tenant: TenantContext;
  config: LandingConfig;
  branding: BrandingConfig | null;
}

export function TenantLandingView({ tenant, config, branding }: Props) {
  const primaryColor = branding?.primaryColor ?? "#3b82f6";
  const ctaHref = config.ctaHref ?? "/sign-in";
  const ctaLabel = config.ctaLabel ?? "Sign in to your account";

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {branding?.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt={tenant.name}
                className="h-7 w-auto object-contain"
              />
            ) : (
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {tenant.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="font-semibold text-foreground">{tenant.name}</span>
          </div>
          <Link
            href={ctaHref}
            className="h-8 px-4 rounded-lg text-sm font-medium flex items-center text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: primaryColor }}
          >
            {ctaLabel}
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 pt-24 pb-16 text-center">
        {config.headline && (
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-4 leading-tight">
            {config.headline}
          </h1>
        )}
        {config.tagline && (
          <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            {config.tagline}
          </p>
        )}
        <Link
          href={ctaHref}
          className="inline-flex h-11 items-center px-8 rounded-xl text-white font-medium transition-opacity hover:opacity-90 active:scale-[0.98]"
          style={{ backgroundColor: primaryColor }}
        >
          {ctaLabel}
        </Link>
      </section>

      {/* Body copy */}
      {config.bodyText && (
        <section className="max-w-4xl mx-auto px-6 pb-16">
          <div className="rounded-2xl border border-border/50 bg-card p-8">
            <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
              {config.bodyText}
            </p>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-border/50 py-8 mt-auto">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="text-sm text-muted-foreground">{tenant.name}</p>
        </div>
      </footer>
    </main>
  );
}

