import { apiRequest, clearAccessToken, setAccessToken } from "@/api/client";
import type {
  AuthTokenResponse,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  SyncStatusResponse,
  UserProfileUpdateRequest,
  UserResponse,
} from "@/api/types";

export async function loginApi(payload: LoginRequest): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>("/api/v1/auth/login", {
    method: "POST",
    body: payload,
    skipAuthRefresh: true,
  });
  setAccessToken(res.access_token);
  return res;
}

export async function registerApi(payload: RegisterRequest): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>("/api/v1/auth/register", {
    method: "POST",
    body: payload,
    skipAuthRefresh: true,
  });
  setAccessToken(res.access_token);
  return res;
}

export async function logoutApi(): Promise<MessageResponse> {
  try {
    return await apiRequest<MessageResponse>("/api/v1/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  } finally {
    clearAccessToken();
  }
}

export async function fetchMeApi(): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/v1/auth/me");
}

export async function updateProfileApi(
  payload: UserProfileUpdateRequest,
): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/v1/auth/me", {
    method: "PATCH",
    body: payload,
  });
}

export async function fetchSyncStatusApi(): Promise<SyncStatusResponse> {
  return apiRequest<SyncStatusResponse>("/api/v1/platforms/status");
}
