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
  const opt = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

  await withTenant(tenantId, async (tx) => {
    const values = {
      tenantId,
      legalName: input.legalName.trim(),
      tradeName: opt(input.tradeName),
      plantName: opt(input.plantName),
      addressLine1: opt(input.addressLine1),
      addressLine2: opt(input.addressLine2),
      city: opt(input.city),
      state: opt(input.state),
      stateCode: opt(input.stateCode),
      pincode: opt(input.pincode),
      country: opt(input.country) ?? "India",
      gstin: opt(input.gstin),
      pan: opt(input.pan),
      phone: opt(input.phone),
      email: opt(input.email),
      website: opt(input.website),
      bankName: opt(input.bankName),
      bankAccountNo: opt(input.bankAccountNo),
      bankIfsc: opt(input.bankIfsc),
      bankBranch: opt(input.bankBranch),
      defaultTerms: opt(input.defaultTerms),
      policies: opt(input.policies),
      logoFileId: opt(input.logoFileId),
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

