import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type SoStatus = "draft" | "confirmed" | "in_production" | "ready" | "dispatched" | "cancelled";

export interface SalesOrder {
  id: string;
  soNo: string;
  enquiryId: string | null;
  quotationId: string | null;
  partyId: string | null;
  status: SoStatus;
  orderDate: string;
  expectedDelivery: string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  notes: string | null;
  party?: { id: string; name: string } | null;
}

export interface SoItem {
  id: string;
  soId: string;
  itemId: string | null;
  description: string;
  qty: string;
  uom: string | null;
  rate: string;
  taxPercent: string;
  lineTotal: string;
  qtyFulfilled: string;
  position: number;
}

export const soKeys = {
  all: ["qk", "sales-orders"] as const,
  lists: () => [...soKeys.all, "list"] as const,
  list: (filters: Record<string, string>) => [...soKeys.lists(), filters] as const,
  detail: (id: string) => [...soKeys.all, id] as const,
  items: (id: string) => [...soKeys.detail(id), "items"] as const,
};

export function useSalesOrders(filters?: { status?: SoStatus; partyId?: string }) {
  return useQuery({
    queryKey: soKeys.list(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<SalesOrder[]>>("qk/sales-orders", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useSalesOrder(soId: string) {
  return useQuery({
    queryKey: soKeys.detail(soId),
    queryFn: () => apiFetch<ApiResponse<SalesOrder>>(`qk/sales-orders/${soId}`),
    enabled: !!soId,
  });
}

export function useSoItems(soId: string) {
  return useQuery({
    queryKey: soKeys.items(soId),
    queryFn: () => apiFetch<ApiResponse<SoItem[]>>(`qk/sales-orders/${soId}/items`),
    enabled: !!soId,
  });
}

export function useConfirmSo(soId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<ApiResponse<SalesOrder>>(`qk/sales-orders/${soId}/confirm`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: soKeys.detail(soId) });
      queryClient.invalidateQueries({ queryKey: soKeys.lists() });
    },
  });
}

