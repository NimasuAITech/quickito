import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/platform-admin";
import type { Metadata } from "next";
import { listModulePricing } from "@/lib/trial-billing";
import { PricingClient } from "./pricing-client";

export const metadata: Metadata = { title: "Platform Admin — Module Pricing" };

export default async function SuperAdminPricingPage() {
  await requirePlatformAdmin().catch(() => notFound());
  const items = await listModulePricing();
  return <PricingClient initialItems={items} />;
}
