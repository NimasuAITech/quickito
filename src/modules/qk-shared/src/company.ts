import { withTenant } from "@nimasu/qk-db";
import { qkCompanyProfile } from "@nimasu/qk-db";
import { eq } from "drizzle-orm";
import type { CompanyProfileInput } from "@nimasu/types";

export async function getCompanyProfile(tenantId: string) {
  try {
    return await withTenant(tenantId, async (tx) => {
      return tx.query.qkCompanyProfile.findFirst({
        where: eq(qkCompanyProfile.tenantId, tenantId),
      });
    });
  } catch (err) {
    // qk_company_profile only exists in the quickito schema; in a non-quickito
    // vertical the relation is absent — treat as "no profile" rather than error.
    if (err instanceof Error && /does not exist/i.test(err.message)) {
      return undefined;
    }
    throw err;
  }
}

export async function upsertCompanyProfile(
  tenantId: string,
  input: CompanyProfileInput
): Promise<void> {
  await withTenant(tenantId, async (tx) => {
    const values = {
      tenantId,
      legalName: input.legalName,
      tradeName: input.tradeName ?? null,
      plantName: input.plantName ?? null,
      addressLine1: input.addressLine1 ?? null,
      addressLine2: input.addressLine2 ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      stateCode: input.stateCode ?? null,
      pincode: input.pincode ?? null,
      country: input.country ?? "India",
      gstin: input.gstin ?? null,
      pan: input.pan ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      website: input.website ?? null,
      bankName: input.bankName ?? null,
      bankAccountNo: input.bankAccountNo ?? null,
      bankIfsc: input.bankIfsc ?? null,
      bankBranch: input.bankBranch ?? null,
      defaultTerms: input.defaultTerms ?? null,
      policies: input.policies ?? null,
      logoFileId: input.logoFileId ?? null,
      updatedAt: new Date(),
    };
    await tx
      .insert(qkCompanyProfile)
      .values(values)
      .onConflictDoUpdate({
        target: qkCompanyProfile.tenantId,
        set: {
          legalName: values.legalName,
          tradeName: values.tradeName,
          plantName: values.plantName,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2,
          city: values.city,
          state: values.state,
          stateCode: values.stateCode,
          pincode: values.pincode,
          country: values.country,
          gstin: values.gstin,
          pan: values.pan,
          phone: values.phone,
          email: values.email,
          website: values.website,
          bankName: values.bankName,
          bankAccountNo: values.bankAccountNo,
          bankIfsc: values.bankIfsc,
          bankBranch: values.bankBranch,
          defaultTerms: values.defaultTerms,
          policies: values.policies,
          logoFileId: values.logoFileId,
          updatedAt: values.updatedAt,
        },
      });
  });
}

