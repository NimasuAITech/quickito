/** @type {import('next').NextConfig} */
// This repo owns apps/web. Pre-built @nimasu/* packages ship ESM dist and need no
// transpiling; source packages do — @nimasu/ui plus this vertical's own source
// packages (qk-* + the quickito aggregator + qk-db).
const nextConfig = {
  // Inline PLATFORM_DOMAIN at build time so it's available in Edge middleware.
  // In dev: set PLATFORM_DOMAIN=localhost:3000 in .env.local (default fallback).
  // In prod: set PLATFORM_DOMAIN=quickito.app (or your actual domain).
  env: {
    PLATFORM_DOMAIN: process.env.PLATFORM_DOMAIN ?? "localhost:3000",
  },
  transpilePackages: [
    "@nimasu/ui",
    "@nimasu/quickito",
    "@nimasu/qk-shared",
    "@nimasu/qk-enquiry",
    "@nimasu/qk-inventory",
    "@nimasu/qk-bom",
    "@nimasu/qk-sales",
    "@nimasu/qk-purchase",
    "@nimasu/qk-billing",
    "@nimasu/qk-compliance",
    "@nimasu/qk-db",
  ],
  serverExternalPackages: ["@neondatabase/serverless"],
  experimental: {
    staleTimes: {
      dynamic: 0,
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "imagedelivery.net" },
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
    ],
  },
};

export default nextConfig;

