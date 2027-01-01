"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type {
  BillingStatusResponse,
  CreateOrderResponse,
  VerifyPaymentRequest,
} from "@/api/types";
import { AUTH_ME_QUERY_KEY } from "@/hooks/useAuth";

export const BILLING_KEYS = {
  status: ["billing", "status"] as const,
};

export function useBillingStatus() {
  return useQuery({
    queryKey: BILLING_KEYS.status,
    queryFn: () => apiRequest<BillingStatusResponse>("/api/v1/billing/status"),
  });
}

export function useCreateOrder() {
  return useMutation({
    mutationFn: (planId: string) =>
      apiRequest<CreateOrderResponse>("/api/v1/billing/create-order", {
        method: "POST",
        body: { plan_id: planId },
      }),
    onError: (err: Error) => {
      toast.error(err.message || "Unable to initialize payment order.");
    },
  });
}

export function useVerifyPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: VerifyPaymentRequest) =>
      apiRequest<BillingStatusResponse>("/api/v1/billing/verify", {
        method: "POST",
        body: payload,
      }),
    onSuccess: (status) => {
      queryClient.setQueryData(BILLING_KEYS.status, status);
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["ai"] });
      toast.success(
        `Recharge confirmed! Premium active for ${status.days_remaining} days.`,
      );
    },
    onError: (err: Error) => {
      toast.error(err.message || "Payment verification failed.");
    },
  });
}

export function useDevRecharge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (planId: string) =>
      apiRequest<BillingStatusResponse>("/api/v1/billing/dev-recharge", {
        method: "POST",
        body: { plan_id: planId },
      }),
    onSuccess: (status) => {
      queryClient.setQueryData(BILLING_KEYS.status, status);
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["ai"] });
      toast.success(
        `Sandbox recharge activated! Premium active for ${status.days_remaining} days.`,
      );
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to complete sandbox recharge.");
    },
  });
}
