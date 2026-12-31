/**
 * Platform + vertical module registration.
 * Called once at app startup (in instrumentation.ts or similar).
 *
 * All manifests must be registered before any request is handled so that:
 *  - The sidebar nav is assembled correctly
 *  - Module install/uninstall works
 *  - DB syncs manifests to module_registry table
 */

import { registerManifest, syncManifestsToDB } from "@nimasu/core-registry";

// Platform modules
import { brandingManifest } from "@nimasu/platform-branding";
import { landingPageManifest } from "@nimasu/platform-landing-page";
import { auditManifest } from "@nimasu/platform-audit";
import { featureFlagsManifest } from "@nimasu/platform-feature-flags";
import { notificationsManifest } from "@nimasu/platform-notifications";
import { fileServiceManifest } from "@nimasu/platform-file-service";
import { paymentsManifest } from "@nimasu/platform-payments";
import { aiGatewayManifest } from "@nimasu/platform-ai-gateway";

// Active vertical's modules — this repo owns apps/web and imports its own vertical
// aggregator directly via lib/active-vertical.ts.
import { activeVerticalModules } from "./active-vertical";

export async function registerAllModules(): Promise<void> {
  // Platform modules
  registerManifest(brandingManifest);
  registerManifest(landingPageManifest);
  registerManifest(auditManifest);
  registerManifest(featureFlagsManifest);
  registerManifest(notificationsManifest);
  registerManifest(fileServiceManifest);
  registerManifest(paymentsManifest);
  registerManifest(aiGatewayManifest);

  // Active vertical's modules
  for (const manifest of activeVerticalModules) {
    registerManifest(manifest);
  }

  // Sync to DB in the background (non-blocking, idempotent) so server/isolate
  // initialization never blocks or fails on a slow DB cold start.
  void syncManifestsToDB().catch((err) => {
    console.warn("[register-modules] Background manifest sync failed:", err);
  });
}

