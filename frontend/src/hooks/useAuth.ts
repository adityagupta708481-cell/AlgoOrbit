"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  fetchMeApi,
  loginApi,
  logoutApi,
  registerApi,
  updateProfileApi,
} from "@/api/queries/auth";
import type {
  LoginRequest,
  RegisterRequest,
  UserProfileUpdateRequest,
} from "@/api/types";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

export function useCurrentUser() {
  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchMeApi,
    retry: false,
  });
}

export function useAuthActions() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const loginMutation = useMutation({
    mutationFn: (payload: LoginRequest) => loginApi(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data.user);
      toast.success("Signed in successfully.");
      router.push(data.user.onboarding_completed ? "/dashboard" : "/onboarding");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to sign in.");
    },
  });

  const registerMutation = useMutation({
    mutationFn: (payload: RegisterRequest) => registerApi(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, data.user);
      toast.success("Account created. Let's set up your profile.");
      router.push("/onboarding");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to create account.");
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (payload: UserProfileUpdateRequest) => updateProfileApi(payload),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutApi,
    onSuccess: () => {
      queryClient.clear();
      router.push("/");
    },
  });

  return {
    loginMutation,
    registerMutation,
    updateProfileMutation,
    logoutMutation,
  };
}
