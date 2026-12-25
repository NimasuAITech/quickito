import { type NextRequest, NextResponse } from "next/server";
import { stripeProvider } from "@nimasu/platform-payments/stripe";
import { db, withTenant } from "@/lib/active-db";
import { subscriptions, tenants } from "@/lib/active-db";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";

  let event;
  try {
    event = stripeProvider.normalizeWebhookEvent(body, signature);
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const tenantId = event.tenantId;
  if (!tenantId) {
    return NextResponse.json({ received: true });
  }

  switch (event.type) {
    case "subscription.created":
    case "subscription.updated": {
      const meta = event.metadata as Record<string, unknown>;
      // Subscription updates are handled by the payments module
      // For now just log the event
      console.log(`Subscription ${event.type} for tenant ${tenantId}`);
      break;
    }

    case "subscription.canceled": {
      // Update tenant status to cancelled if subscription ends
      await db.update(tenants)
        .set({ status: "cancelled" })
        .where(eq(tenants.id, tenantId));
      break;
    }

    case "invoice.payment_failed": {
      await db.update(tenants)
        .set({ status: "suspended" })
        .where(eq(tenants.id, tenantId));
      break;
    }

    case "invoice.paid": {
      await db.update(tenants)
        .set({ status: "active" })
        .where(eq(tenants.id, tenantId));
      break;
    }
  }

  return NextResponse.json({ received: true });
}

