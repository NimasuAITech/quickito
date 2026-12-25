import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export interface EinvoiceLogEntry {
  id: string;
  invoiceId: string;
  action: string;
  status: "success" | "failed" | "pending";
  irn: string | null;
  ackNo: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface ComplianceStatus {
  irn: string | null;
  ackNo: string | null;
  ackDate: string | null;
  ewayBillNo: string | null;
  ewayValidUpto: string | null;
  mode: "mock" | "sandbox" | "live";
  credentialsConfigured: boolean;
}

export const complianceKeys = {
  all: ["qk", "compliance"] as const,
  log: (invoiceId: string) => [...complianceKeys.all, "log", invoiceId] as const,
  status: (invoiceId: string) => [...complianceKeys.all, "status", invoiceId] as const,
  credentials: [...["qk", "compliance", "credentials"]] as const,
};

export function useEinvoiceLog(invoiceId: string) {
  return useQuery({
    queryKey: complianceKeys.log(invoiceId),
    queryFn: () => apiFetch<ApiResponse<{ log: EinvoiceLogEntry[]; status: ComplianceStatus }>>(`qk/invoices/${invoiceId}/einvoice-log`),
    enabled: !!invoiceId,
  });
}

export function useGenerateIrn(invoiceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<ApiResponse<{ irn: string; ackNo: string; ackDate: string; logId: string }>>(`qk/invoices/${invoiceId}/generate-einvoice`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: complianceKeys.log(invoiceId) });
      queryClient.invalidateQueries({ queryKey: complianceKeys.status(invoiceId) });
      queryClient.invalidateQueries({ queryKey: ["qk", "billing", "invoices"] });
    },
  });
}

export function useGenerateEway(invoiceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data?: { vehicleNo?: string; distance?: number }) =>
      apiPost<ApiResponse<{ ewayBillNo: string }>>(`qk/invoices/${invoiceId}/generate-eway`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: complianceKeys.log(invoiceId) });
      queryClient.invalidateQueries({ queryKey: complianceKeys.status(invoiceId) });
    },
  });
}

export function useCancelIrn(invoiceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data?: { cancelReason?: string }) =>
      apiPost<ApiResponse<{ success: boolean }>>(`qk/invoices/${invoiceId}/cancel-einvoice`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: complianceKeys.log(invoiceId) });
      queryClient.invalidateQueries({ queryKey: complianceKeys.status(invoiceId) });
    },
  });
}

