import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export interface StockItem {
  id: string;
  itemCode: string;
  itemName: string;
  uom: string | null;
  category: string | null;
  reorderLevel: string | null;
  currentStock: string;
  reservedStock: string;
  availableStock: string;
  lastMovementAt: string | null;
}

export interface StockMovement {
  id: string;
  itemId: string;
  movementType: string;
  qty: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
}

export const inventoryKeys = {
  all: ["qk", "inventory"] as const,
  lists: () => [...inventoryKeys.all, "list"] as const,
  list: (filters: Record<string, string>) => [...inventoryKeys.lists(), filters] as const,
  detail: (id: string) => [...inventoryKeys.all, id] as const,
  movements: (id: string) => [...inventoryKeys.detail(id), "movements"] as const,
};

export function useStock(filters?: { search?: string; category?: string; belowReorder?: boolean }) {
  return useQuery({
    queryKey: inventoryKeys.list(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<StockItem[]>>("qk/inventory/stock", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useStockItem(itemId: string) {
  return useQuery({
    queryKey: inventoryKeys.detail(itemId),
    queryFn: () => apiFetch<ApiResponse<StockItem>>(`qk/inventory/stock/${itemId}`),
    enabled: !!itemId,
  });
}

export function useStockMovements(itemId: string) {
  return useQuery({
    queryKey: inventoryKeys.movements(itemId),
    queryFn: () =>
      apiFetch<ApiResponse<StockMovement[]>>(`qk/inventory/stock/${itemId}/movements`),
    enabled: !!itemId,
  });
}

export function useStockAdjust() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { itemId: string; qty: number; note?: string; movementType: "in" | "out" | "adjustment" }) =>
      apiPost<ApiResponse<StockMovement>>("qk/inventory/adjustments", data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.detail(vars.itemId) });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() });
    },
  });
}

export function useStockTransfer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { fromLocationId: string; toLocationId: string; itemId: string; qty: number; note?: string }) =>
      apiPost<ApiResponse<{ id: string }>>("qk/inventory/transfers", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() });
    },
  });
}

