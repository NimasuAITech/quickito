"use server";
import { revalidatePath } from "next/cache";
import { can } from "@nimasu/qk-shared";
import { getEnquiry, replaceEnquiryLines, replaceQuotationLines, approveQuotation, updateQuotationTerms } from "@nimasu/qk-enquiry";
import { replaceSalesOrderLines, type EditLine } from "@nimasu/qk-sales";
import { syncSalesOrderDocs, replaceInvoiceLines } from "@nimasu/qk-billing";
import { listSalesOrders } from "@nimasu/qk-sales";
import { requireTenantContext } from "./tenant";
import { requireSession } from "./session";

async function guard(permission: Parameters<typeof can>[1]) {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, permission)) throw new Error("Forbidden");
  return tenant.id;
}

export async function saveLines(kind: "enquiry" | "so" | "quote" | "invoice", id: string, lines: EditLine[]): Promise<string | null> {
  try {
    if (kind === "so") await replaceSalesOrderLines(await guard("qk:sales-order:update"), id, lines);
    else if (kind === "quote") await replaceQuotationLines(await guard("qk:quotation:update"), id, lines);
    else if (kind === "invoice") await replaceInvoiceLines(await guard("qk:invoice:update"), id, lines);
    else await replaceEnquiryLines(await guard("qk:enquiry:update"), id, lines);
    revalidatePath("/dashboard", "layout");
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Save failed";
  }
}

export async function enquiryLines(id: string): Promise<EditLine[]> {
  const data = await getEnquiry(await guard("qk:enquiry:read"), id);
  return (data?.items ?? []).map((i) => ({ description: i.description, qty: i.qty, uom: i.uom ?? "", itemId: i.itemId, meta: i.meta, rate: "0", taxRate: "0", discountPct: "0" }));
}

export async function approveQuote(id: string) {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!["owner", "admin"].includes(String(qkUser.tenantRole))) throw new Error("Only an owner or admin can approve");
  await approveQuotation(tenant.id, id, qkUser.id);
  revalidatePath("/dashboard", "layout");
}

export async function saveTerms(id: string, terms: string) {
  await updateQuotationTerms(await guard("qk:quotation:update"), id, terms);
  revalidatePath("/dashboard", "layout");
}

export async function syncAllOrders() {
  const tenantId = await guard("qk:sales-order:update");
  const { qkUser } = await requireSession();
  for (const so of await listSalesOrders(tenantId)) await syncSalesOrderDocs(tenantId, qkUser.id, so.id);
  revalidatePath("/dashboard", "layout");
}
