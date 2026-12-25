// Quickito vertical module aggregator.
// Modules are added here as each phase lands.
import type { ModuleManifest } from "@nimasu/types";
import { qkEnquiryManifest } from "@nimasu/qk-enquiry";
import { qkInventoryManifest } from "@nimasu/qk-inventory";
import { qkBomManifest } from "@nimasu/qk-bom";
import { qkSalesManifest } from "@nimasu/qk-sales";
import { qkPurchaseManifest } from "@nimasu/qk-purchase";
import { qkBillingManifest } from "@nimasu/qk-billing";
import { qkComplianceManifest } from "@nimasu/qk-compliance/manifest";

export const quickitoVerticalModules: ModuleManifest[] = [qkEnquiryManifest, qkInventoryManifest, qkBomManifest, qkSalesManifest, qkPurchaseManifest, qkBillingManifest, qkComplianceManifest];

export * from "@nimasu/qk-shared";

