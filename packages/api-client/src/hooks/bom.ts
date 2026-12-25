import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiPost } from "../lib/client";
import type { ApiResponse } from "@nimasu/types";

export type BomStatus = "draft" | "published" | "archived";

export interface BomRow {
  id: string;
  bomNo: string;
  version: number;
  itemId: string;
  itemCode: string;
  itemName: string;
  outputQty: string;
  uom: string | null;
  status: BomStatus;
  totalCost: number;
  unitCost: number;
  processId: string | null;
  processName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BomComponent {
  id: string;
  bomId: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  qty: string;
  uom: string | null;
  scrapPct: string;
  standardCost: string | null;
  lineCost: number;
  position: number;
}

export interface ProcessRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  stepCount: number;
}

export const bomKeys = {
  all: ["qk", "bom"] as const,
  lists: () => [...bomKeys.all, "list"] as const,
  list: (filters: Record<string, string>) => [...bomKeys.lists(), filters] as const,
  detail: (id: string) => [...bomKeys.all, id] as const,
  processes: ["qk", "bom", "processes"] as const,
};

export function useBoms(filters?: { status?: BomStatus; itemId?: string }) {
  return useQuery({
    queryKey: bomKeys.list(filters as Record<string, string> ?? {}),
    queryFn: () =>
      apiFetch<ApiResponse<BomRow[]>>("qk/bom", {
        searchParams: filters as Record<string, string>,
      }),
  });
}

export function useBom(bomId: string) {
  return useQuery({
    queryKey: bomKeys.detail(bomId),
    queryFn: () => apiFetch<ApiResponse<BomRow & { components: BomComponent[] }>>(`qk/bom/${bomId}`),
    enabled: !!bomId,
  });
}

export function useProcesses() {
  return useQuery({
    queryKey: bomKeys.processes,
    queryFn: () => apiFetch<ApiResponse<ProcessRow[]>>("qk/bom/processes"),
  });
}

export function usePublishBom(bomId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<ApiResponse<BomRow>>(`qk/bom/${bomId}/publish`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bomKeys.detail(bomId) });
      queryClient.invalidateQueries({ queryKey: bomKeys.lists() });
    },
  });
}

