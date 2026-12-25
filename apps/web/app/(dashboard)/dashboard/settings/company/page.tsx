import { requireTenantContext } from "@/lib/tenant";
import { getCompanyProfile } from "@nimasu/qk-shared";
import { CompanyProfileView } from "@nimasu/qk-shared/ui";

export default async function Page() {
  const tenant = await requireTenantContext();
  const p = await getCompanyProfile(tenant.id);
  const initial = p
    ? {
        legalName: p.legalName,
        tradeName: p.tradeName ?? "",
        plantName: p.plantName ?? "",
        addressLine1: p.addressLine1 ?? "",
        addressLine2: p.addressLine2 ?? "",
        city: p.city ?? "",
        state: p.state ?? "",
        stateCode: p.stateCode ?? "",
        pincode: p.pincode ?? "",
        country: p.country ?? "India",
        gstin: p.gstin ?? "",
        pan: p.pan ?? "",
        phone: p.phone ?? "",
        email: p.email ?? "",
        website: p.website ?? "",
        bankName: p.bankName ?? "",
        bankAccountNo: p.bankAccountNo ?? "",
        bankIfsc: p.bankIfsc ?? "",
        bankBranch: p.bankBranch ?? "",
        defaultTerms: p.defaultTerms ?? "",
        policies: p.policies ?? "",
        logoFileId: p.logoFileId ?? "",
      }
    : null;
  return <CompanyProfileView initial={initial} />;
}

