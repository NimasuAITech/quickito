"use client";

import { siteTheme } from "@/lib/site-theme";
import { useState, useEffect } from "react";
import Link from "next/link";
import { signIn } from "@nimasu/auth/client";

export default function SignInPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errParam = params.get("error");
    if (errParam) {
      setError(errParam);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const email = form.get("email") as string;
    const password = form.get("password") as string;

    try {
      const result = await signIn.email({ email, password });

      if (result.error) {
        const msg = result.error.message ?? "Sign in failed";
        window.location.assign(`/sign-in?error=${encodeURIComponent(msg)}`);
        return;
      }

      // Full-page navigation so the freshly-set session cookie is guaranteed
      // to be sent on the dashboard request (a soft RSC push can race the
      // cookie write and bounce back to sign-in).
      window.location.assign("/dashboard");
      // intentionally keep loading=true — button stays disabled until navigation completes
    } catch {
      window.location.assign(`/sign-in?error=${encodeURIComponent("Sign in failed. Please check your credentials.")}`);
    }
  }

  return (
    <div className={`${siteTheme} min-h-screen flex bg-background`}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col w-1/2 bg-brand-gradient p-12 text-white">
        <div className="flex items-center gap-3 mb-auto">
          <img src="/assets/quickito-logo.svg" alt="" className="w-8 h-8 object-contain" />
          <span className="font-semibold text-lg">Quickito</span>
        </div>
        <div>
          <blockquote className="text-2xl font-medium leading-relaxed mb-4">
            &ldquo;From enquiry to dispatch — one system for the whole factory floor.&rdquo;
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center font-semibold">
              R
            </div>
            <div>
              <p className="font-semibold">Ravi Admin</p>
              <p className="text-sm text-white/70">Factory Admin · Acme Mfg</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center bg-background p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground">Welcome back</h1>
            <p className="text-muted-foreground mt-1.5">Sign in to your factory workspace</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                placeholder="you@acme.mfg"
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-foreground">
                  Password
                </label>
                <a href="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </a>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                required
                placeholder="••••••••"
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {error && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 active:scale-[0.98] transition-all shadow-sm disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don&apos;t have an account?{" "}
            <Link href="/sign-up" className="text-primary font-medium hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

