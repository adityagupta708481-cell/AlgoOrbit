import type { AuthTokenResponse } from "./types";

export interface ProblemDetails {
  type?: string;
  title?: string;
  status: number;
  detail: string;
  instance?: string;
  request_id?: string;
  retry_after?: number;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail);
    this.name = "ApiError";
    this.status = problem.status;
    this.problem = problem;
  }
}

const DEFAULT_TIMEOUT_MS = 12_000;
const REFRESH_TIMEOUT_MS = 8_000;

// Strict in-memory access token storage — NEVER persisted to localStorage or sessionStorage.
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let redirectToLoginInFlight = false;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  if (token) {
    redirectToLoginInFlight = false;
  }
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

const NO_REFRESH_PATHS = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/refresh",
]);

function createTimeoutController(
  timeoutMs: number,
  externalSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    },
  };
}

async function executeSingleFlightRefresh(): Promise<string | null> {
  if (refreshInFlight !== null) {
    return refreshInFlight;
  }

  refreshInFlight = (async (): Promise<string | null> => {
    const { signal, cleanup } = createTimeoutController(REFRESH_TIMEOUT_MS);
    try {
      const response = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal,
      });
      if (!response.ok) {
        clearAccessToken();
        return null;
      }
      const data = (await response.json()) as AuthTokenResponse;
      setAccessToken(data.access_token);
      return data.access_token;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      cleanup();
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as Partial<ProblemDetails>;
    return new ApiError({
      status: body.status ?? response.status,
      title: body.title ?? response.statusText,
      detail: body.detail ?? `Request failed with status ${response.status}`,
      type: body.type,
      instance: body.instance,
      request_id: body.request_id,
      retry_after: body.retry_after,
    });
  } catch {
    return new ApiError({
      status: response.status,
      title: response.statusText,
      detail: `Request failed with status ${response.status}`,
    });
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    headers = {},
    skipAuthRefresh = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
  } = options;

  const buildHeaders = (token: string | null): Record<string, string> => {
    const merged: Record<string, string> = { ...headers };
    if (body !== undefined && !merged["Content-Type"]) {
      merged["Content-Type"] = "application/json";
    }
    if (token) {
      merged["Authorization"] = `Bearer ${token}`;
    }
    return merged;
  };

  const performFetch = async (token: string | null): Promise<Response> => {
    const { signal, cleanup, didTimeout } = createTimeoutController(
      timeoutMs,
      externalSignal,
    );
    try {
      return await fetch(path, {
        method,
        credentials: "include",
        headers: buildHeaders(token),
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal,
      });
    } catch (error) {
      if (didTimeout()) {
        throw new ApiError({
          status: 408,
          title: "Request Timeout",
          detail: "The server took too long to respond. Please try again.",
        });
      }
      throw error;
    } finally {
      cleanup();
    }
  };

  let response = await performFetch(inMemoryAccessToken);

  if (response.status === 401 && !skipAuthRefresh && !NO_REFRESH_PATHS.has(path)) {
    const refreshedToken = await executeSingleFlightRefresh();
    if (refreshedToken) {
      response = await performFetch(refreshedToken);
    } else {
      if (
        typeof window !== "undefined" &&
        !redirectToLoginInFlight &&
        !window.location.pathname.startsWith("/login")
      ) {
        redirectToLoginInFlight = true;
        window.location.replace("/login?reason=expired");
      }
      throw await parseErrorResponse(response);
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
