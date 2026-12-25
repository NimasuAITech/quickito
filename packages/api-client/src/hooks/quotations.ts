import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost, apiPatch } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type QuotationStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "rejected"
  | "expired";

export interface Quotation {
  id: string;
  quotationNo: string;
  version: number;
  enquiryId: string | null;
  partyId: string | null;
  status: QuotationStatus;
  quoteDate: string;
  validTill: string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  terms: string | null;
  party?: { id: string; name: string } | null;
}

export interface QuotationItem {
  id: string;
  quotationId: string;
  itemId: string | null;
  description: string;
  qty: string;
  uom: string | null;
  rate: string;
  taxPercent: string;
  amount: string;
  position: number;
}

export const quotationKeys = {
  all: ["qk", "quotations"] as const,
  lists: () => [...quotationKeys.all, "list"] as const,
  list: (filters: Record<string, string>) =>
    [...quotationKeys.lists(), filters] as const,
  detail: (id: string) => [...quotationKeys.all, id] as const,
  items: (id: string) => [...quotationKeys.detail(id), "items"] as const,
};

export function useQuotations(filters?: {
  status?: QuotationStatus;
  partyId?: string;
}) {
  return useQuery({
    queryKey: quotationKeys.list(filters ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<Quotation[]>>("qk/quotations", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useQuotation(quotationId: string) {
  return useQuery({
    queryKey: quotationKeys.detail(quotationId),
    queryFn: () =>
      apiFetch<ApiResponse<Quotation>>(`qk/quotations/${quotationId}`),
    enabled: !!quotationId,
  });
}

export function useQuotationItems(quotationId: string) {
  return useQuery({
    queryKey: quotationKeys.items(quotationId),
    queryFn: () =>
      apiFetch<ApiResponse<QuotationItem[]>>(
        `qk/quotations/${quotationId}/items`,
      ),
    enabled: !!quotationId,
  });
}

export function useCreateQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      enquiryId?: string;
      partyId?: string;
      validTill?: string;
      terms?: string;
      items: Array<{
        itemId?: string;
        description: string;
        qty: number;
        uom?: string;
        rate: number;
        taxPercent?: number;
      }>;
    }) => apiPost<ApiResponse<Quotation>>("qk/quotations", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.lists() });
    },
  });
}

export function useUpdateQuotationStatus(quotationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { status: QuotationStatus }) =>
      apiPatch<ApiResponse<Quotation>>(`qk/quotations/${quotationId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: quotationKeys.detail(quotationId),
      });
      queryClient.invalidateQueries({ queryKey: quotationKeys.lists() });
    },
  });
}

