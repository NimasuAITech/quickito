import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";
import { enquiryKeys } from "./enquiries";

export interface Followup {
  id: string;
  enquiryId: string;
  note: string;
  dueAt: string | null;
  doneAt: string | null;
  createdBy: string | null;
  createdAt: string;
  enquiry?: { id: string; enquiryNo: string; subject: string } | null;
}

export type FollowupBucket = "today" | "overdue" | "upcoming" | "done";

export const followupKeys = {
  all: ["qk", "followups"] as const,
  lists: () => [...followupKeys.all, "list"] as const,
  list: (filters: Record<string, string>) =>
    [...followupKeys.lists(), filters] as const,
  forEnquiry: (enquiryId: string) => [...followupKeys.all, "enquiry", enquiryId] as const,
};

export function useFollowups(filters?: { bucket?: FollowupBucket; enquiryId?: string }) {
  return useQuery({
    queryKey: followupKeys.list(filters ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<Followup[]>>("qk/followups", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useEnquiryFollowups(enquiryId: string) {
  return useQuery({
    queryKey: followupKeys.forEnquiry(enquiryId),
    queryFn: () =>
      apiFetch<ApiResponse<Followup[]>>(`qk/enquiries/${enquiryId}/followups`),
    enabled: !!enquiryId,
  });
}

export function useCreateFollowup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { enquiryId: string; note: string; dueAt?: string }) =>
      apiPost<ApiResponse<Followup>>("qk/followups", data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: followupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: followupKeys.forEnquiry(vars.enquiryId) });
      queryClient.invalidateQueries({ queryKey: enquiryKeys.detail(vars.enquiryId) });
    },
  });
}

export function useCompleteFollowup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (followupId: string) =>
      apiPost<ApiResponse<Followup>>(`qk/followups/${followupId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: followupKeys.all });
    },
  });
}

