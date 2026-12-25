import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost, apiPatch } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type EnquiryStatus = "new" | "in_progress" | "quoted" | "won" | "lost";

export interface Enquiry {
  id: string;
  enquiryNo: string;
  partyId: string | null;
  contactName: string | null;
  subject: string;
  details: string | null;
  status: EnquiryStatus;
  source: string | null;
  expectedValue: string | null;
  nextFollowUpAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  party?: { id: string; name: string } | null;
}

export interface EnquiryItem {
  id: string;
  enquiryId: string;
  itemId: string | null;
  description: string;
  qty: string;
  uom: string | null;
  position: number;
}

export const enquiryKeys = {
  all: ["qk", "enquiries"] as const,
  lists: () => [...enquiryKeys.all, "list"] as const,
  list: (filters: Record<string, string>) =>
    [...enquiryKeys.lists(), filters] as const,
  detail: (id: string) => [...enquiryKeys.all, id] as const,
  items: (id: string) => [...enquiryKeys.detail(id), "items"] as const,
};

export function useEnquiries(filters?: {
  status?: EnquiryStatus;
  partyId?: string;
}) {
  return useQuery({
    queryKey: enquiryKeys.list(filters ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<Enquiry[]>>("qk/enquiries", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useEnquiry(enquiryId: string) {
  return useQuery({
    queryKey: enquiryKeys.detail(enquiryId),
    queryFn: () => apiFetch<ApiResponse<Enquiry>>(`qk/enquiries/${enquiryId}`),
    enabled: !!enquiryId,
  });
}

export function useEnquiryItems(enquiryId: string) {
  return useQuery({
    queryKey: enquiryKeys.items(enquiryId),
    queryFn: () =>
      apiFetch<ApiResponse<EnquiryItem[]>>(`qk/enquiries/${enquiryId}/items`),
    enabled: !!enquiryId,
  });
}

export function useCreateEnquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      subject: string;
      partyId?: string;
      contactName?: string;
      details?: string;
      source?: string;
      expectedValue?: number;
      nextFollowUpAt?: string;
    }) => apiPost<ApiResponse<Enquiry>>("qk/enquiries", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: enquiryKeys.lists() });
    },
  });
}

export function useUpdateEnquiry(enquiryId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Enquiry>) =>
      apiPatch<ApiResponse<Enquiry>>(`qk/enquiries/${enquiryId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: enquiryKeys.detail(enquiryId),
      });
      queryClient.invalidateQueries({ queryKey: enquiryKeys.lists() });
    },
  });
}

