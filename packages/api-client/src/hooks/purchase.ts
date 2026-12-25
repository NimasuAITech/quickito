import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type PoStatus = "draft" | "pending" | "approved" | "rejected" | "received" | "cancelled";
export type PrStatus = "draft" | "pending" | "approved" | "rejected" | "converted";

export interface PurchaseRequest {
  id: string;
  prNo: string;
  status: PrStatus;
  requestedBy: string | null;
  notes: string | null;
  createdAt: string;
  itemCount: number;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  prId: string | null;
  partyId: string | null;
  status: PoStatus;
  orderDate: string;
  expectedDelivery: string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  notes: string | null;
  party?: { id: string; name: string } | null;
}

export interface PoItem {
  id: string;
  poId: string;
  itemId: string | null;
  description: string;
  qty: string;
  qtyReceived: string;
  uom: string | null;
  rate: string;
  taxPercent: string;
  lineTotal: string;
}

export const purchaseKeys = {
  all: ["qk", "purchase"] as const,
  requests: () => [...purchaseKeys.all, "requests"] as const,
  requestList: (filters: Record<string, string>) => [...purchaseKeys.requests(), filters] as const,
  orders: () => [...purchaseKeys.all, "orders"] as const,
  orderList: (filters: Record<string, string>) => [...purchaseKeys.orders(), filters] as const,
  orderDetail: (id: string) => [...purchaseKeys.orders(), id] as const,
  orderItems: (id: string) => [...purchaseKeys.orderDetail(id), "items"] as const,
};

export function usePurchaseRequests(filters?: { status?: PrStatus }) {
  return useQuery({
    queryKey: purchaseKeys.requestList(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<PurchaseRequest[]>>("qk/purchase/requests", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function usePurchaseOrders(filters?: { status?: PoStatus; partyId?: string }) {
  return useQuery({
    queryKey: purchaseKeys.orderList(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<PurchaseOrder[]>>("qk/purchase/orders", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function usePurchaseOrder(poId: string) {
  return useQuery({
    queryKey: purchaseKeys.orderDetail(poId),
    queryFn: () => apiFetch<ApiResponse<PurchaseOrder>>(`qk/purchase/orders/${poId}`),
    enabled: !!poId,
  });
}

export function usePoItems(poId: string) {
  return useQuery({
    queryKey: purchaseKeys.orderItems(poId),
    queryFn: () => apiFetch<ApiResponse<PoItem[]>>(`qk/purchase/orders/${poId}/items`),
    enabled: !!poId,
  });
}

export function useSubmitPo(poId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<ApiResponse<PurchaseOrder>>(`qk/purchase/orders/${poId}/submit`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: purchaseKeys.orderDetail(poId) });
      queryClient.invalidateQueries({ queryKey: purchaseKeys.orders() });
    },
  });
}

export function useDecidePo(poId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { decision: "approved" | "rejected"; note?: string }) =>
      apiPost<ApiResponse<PurchaseOrder>>(`qk/purchase/orders/${poId}/decision`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: purchaseKeys.orderDetail(poId) });
      queryClient.invalidateQueries({ queryKey: purchaseKeys.orders() });
    },
  });
}

