import type { Metadata } from "next";
import { listModulePricing } from "@/lib/trial-billing";
import { PricingClient } from "./pricing-client";

export const metadata: Metadata = { title: "Platform Admin — Module Pricing" };

export default async function SuperAdminPricingPage() {
  const items = await listModulePricing();
  return <PricingClient initialItems={items} />;
}
