"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { CollectionRequest, Role } from "@/lib/types";

const BASE: Record<Role, string> = { customer: "/requests", operator: "/operator/requests", admin: "/admin/requests" };

export const useRequest = (role: Role, id: string) =>
  useQuery({ queryKey: ["request", id], queryFn: () => api<CollectionRequest>(`${BASE[role]}/${id}`) });

/** Runs one workflow step, then refreshes everything the new status could affect. */
export function useRequestAction(role: Role, id: string) {
  const queryClient = useQueryClient();
  const refresh = () => {
    for (const key of [["request", id], ["list"], ["stats"], ["notifications"], ["recycling"]]) void queryClient.invalidateQueries({ queryKey: key });
  };
  return useMutation({
    mutationFn: ({ path, body, method = "POST" }: { path: string; body?: unknown; method?: "POST" | "PUT" | "DELETE"; success: string }) => api(`${BASE[role]}/${id}${path}`, { method, body }),
    onSuccess: (_data, { success, method }) => {
      toast.success(success);
      if (method !== "DELETE") refresh();
    },
    // A conflict means someone else acted first, so show the current state
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) refresh();
    },
  });
}
