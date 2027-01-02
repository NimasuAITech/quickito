"use client";

import { siteTheme } from "@/lib/site-theme";
import { useState } from "react";
import Link from "next/link";

const inputClass =
  "w-full h-10 rounded-lg border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export default function TrialSignupPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ slug: string; loginUrl: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      companyName: (form.get("companyName") as string)?.trim(),
      contactName: (form.get("contactName") as string)?.trim(),
      email: (form.get("email") as string)?.trim(),
      password: form.get("password") as string,
      phone: (form.get("phone") as string)?.trim(),
    };

    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Sign up failed");
        setLoading(false);
        return;
      }
      setDone(json.data);
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className={`${siteTheme} qk-dark min-h-screen flex items-center justify-center bg-background p-6`}>
      <div className="qk-site w-full max-w-md rounded-2xl border border-border/50 bg-card shadow-soft-md p-8">
        <img src="/assets/quickito-logo.svg" alt="" className="w-10 h-10 mb-5 object-contain" />

        {done ? (
          <>
            <h1 className="text-2xl font-bold text-foreground mb-1.5">Your workspace is ready</h1>
            <p className="text-muted-foreground text-sm mb-6">
              We&apos;ve set up <span className="font-medium text-foreground">{done.slug}</span> with a 14-day trial.
              Enquiry, Inventory, BoM, and Sales Orders are all enabled.
            </p>
            <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm mb-6">
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Sign in at</div>
              <div className="font-mono break-all text-foreground">{done.loginUrl}</div>
              <p className="text-xs text-muted-foreground mt-3">
                On local dev without subdomains, open{" "}
                <span className="font-mono">/sign-in?tenant={done.slug}</span>.
              </p>
            </div>
            <Link
              href={`/sign-in?tenant=${done.slug}`}
              className="block w-full h-10 leading-10 text-center bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Go to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-foreground mb-1.5">Start your Quickito trial</h1>
            <p className="text-muted-foreground text-sm mb-8">Manufacturing ERP · 14-day free trial · no card required</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="companyName" className="block text-sm font-medium text-foreground mb-1.5">Company name</label>
                <input id="companyName" name="companyName" type="text" required placeholder="Acme Manufacturing" className={inputClass} />
              </div>
              <div>
                <label htmlFor="contactName" className="block text-sm font-medium text-foreground mb-1.5">Your name</label>
                <input id="contactName" name="contactName" type="text" placeholder="Ravi Kumar" className={inputClass} />
              </div>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">Work email</label>
                <input id="email" name="email" type="email" required placeholder="you@acme.mfg" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1.5">Password</label>
                  <input id="password" name="password" type="password" required minLength={8} placeholder="••••••••" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-foreground mb-1.5">Phone <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <input id="phone" name="phone" type="tel" placeholder="+91 …" className={inputClass} />
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                {loading ? "Setting up your workspace…" : "Start free trial"}
              </button>
            </form>

            <p className="text-center text-sm text-muted-foreground mt-6">
              Already have a workspace?{" "}
              <Link href="/sign-in" className="text-primary font-medium hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

