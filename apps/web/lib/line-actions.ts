"use server";
import { revalidatePath } from "next/cache";
import { can } from "@nimasu/qk-shared";
import { getEnquiry, replaceEnquiryLines } from "@nimasu/qk-enquiry";
import { replaceSalesOrderLines, type EditLine } from "@nimasu/qk-sales";
import { requireTenantContext } from "./tenant";
import { requireSession } from "./session";

async function guard(permission: Parameters<typeof can>[1]) {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, permission)) throw new Error("Forbidden");
  return tenant.id;
}

export async function saveLines(kind: "enquiry" | "so", id: string, lines: EditLine[]): Promise<string | null> {
  try {
    if (kind === "so") await replaceSalesOrderLines(await guard("qk:sales-order:update"), id, lines);
    else await replaceEnquiryLines(await guard("qk:enquiry:update"), id, lines);
    revalidatePath("/dashboard", "layout");
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Save failed";
  }
}

export async function enquiryLines(id: string): Promise<EditLine[]> {
  const data = await getEnquiry(await guard("qk:enquiry:read"), id);
  return (data?.items ?? []).map((i) => ({ description: i.description, qty: i.qty, uom: i.uom ?? "", itemId: i.itemId, rate: "0", taxRate: "0", discountPct: "0" }));
}
