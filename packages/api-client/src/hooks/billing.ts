import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type InvoiceStatus = "draft" | "finalised" | "cancelled";
export type DispatchStatus = "pending" | "dispatched" | "delivered";

export interface Invoice {
  id: string;
  invoiceNo: string;
  soId: string | null;
  partyId: string | null;
  status: InvoiceStatus;
  invoiceDate: string;
  dueDate: string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  amountPaid: string;
  irn: string | null;
  ewayBillNo: string | null;
  party?: { id: string; name: string } | null;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  description: string;
  hsn: string | null;
  qty: string;
  uom: string | null;
  rate: string;
  taxRate: string;
  lineTotal: string;
}

export interface Dispatch {
  id: string;
  dispatchNo: string;
  soId: string | null;
  invoiceId: string | null;
  status: DispatchStatus;
  dispatchDate: string | null;
  vehicleNo: string | null;
  lrNo: string | null;
  party?: { id: string; name: string } | null;
}

export const billingKeys = {
  all: ["qk", "billing"] as const,
  invoices: () => [...billingKeys.all, "invoices"] as const,
  invoiceList: (filters: Record<string, string>) => [...billingKeys.invoices(), filters] as const,
  invoiceDetail: (id: string) => [...billingKeys.invoices(), id] as const,
  invoiceItems: (id: string) => [...billingKeys.invoiceDetail(id), "items"] as const,
  dispatches: () => [...billingKeys.all, "dispatches"] as const,
  dispatchList: (filters: Record<string, string>) => [...billingKeys.dispatches(), filters] as const,
};

export function useInvoices(filters?: { status?: InvoiceStatus; partyId?: string }) {
  return useQuery({
    queryKey: billingKeys.invoiceList(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<Invoice[]>>("qk/invoices", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useInvoice(invoiceId: string) {
  return useQuery({
    queryKey: billingKeys.invoiceDetail(invoiceId),
    queryFn: () => apiFetch<ApiResponse<{ invoice: Invoice; items: InvoiceItem[] }>>(`qk/invoices/${invoiceId}`),
    enabled: !!invoiceId,
  });
}

export function useDispatches(filters?: { status?: DispatchStatus }) {
  return useQuery({
    queryKey: billingKeys.dispatchList(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<Dispatch[]>>("qk/deliveries", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useFinaliseInvoice(invoiceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<ApiResponse<Invoice>>(`qk/invoices/${invoiceId}/finalise`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.invoiceDetail(invoiceId) });
      queryClient.invalidateQueries({ queryKey: billingKeys.invoices() });
    },
  });
}

