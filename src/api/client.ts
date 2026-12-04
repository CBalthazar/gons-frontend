// api/client.ts — shared axios instance: Bearer injection + refresh-on-401.
import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { appEnv } from "@/config/env";
import { getAccessToken } from "@/api/accessToken";

const client = axios.create({
  baseURL: appEnv.apiUrl ?? "/api",
  timeout: 10000,
  // Sends the httpOnly refresh cookie (and any session cookies) cross-origin.
  // Requires the backend CORS allowlist + credentials:true (both present).
  withCredentials: true,
});

client.interceptors.request.use((config) => {
  // In-memory token only — never localStorage (XSS-readable).
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * Single-flight refresh via the shared queue: concurrent 401s share one
 * POST /auth/refresh instead of stampeding the backend (and tripping
 * reuse detection).
 */
async function refreshAccessToken(): Promise<string | null> {
  const { refreshQueue } = await import("@/api/refreshQueue");
  return refreshQueue(async () => {
    try {
      const { refreshSession } = await import("@/api/auth");
      const res = await refreshSession();
      const { setAccessToken } = await import("@/api/accessToken");
      setAccessToken(res.data.accessToken);
      return res.data.accessToken;
    } catch {
      return null;
    }
  });
}

function isRefreshRequest(err: AxiosError): boolean {
  return err.config?.url?.includes("/auth/refresh") ?? false;
}

function shouldAttemptRefresh(err: AxiosError): boolean {
  if (err.response?.status !== 401 || typeof window === "undefined") return false;
  const config = err.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
  if (!config || config._retry || isRefreshRequest(err)) return false;
  return true;
}

async function handleUnauthorized(err: AxiosError): Promise<unknown> {
  // Lazy imports: clear the session and route to login without a full
  // page reload (preserves SPA state). Falls back silently in unit tests.
  try {
    const [{ useAuthStore }, { default: router }] = await Promise.all([
      import("@/stores/auth"),
      import("@/router"),
    ]);
    const store = useAuthStore();
    if (store.isAuthenticated) {
      await store.logout();
      const current = router.currentRoute.value;
      if (current.path !== "/login" && current.path !== "/register") {
        await router.push({
          path: "/login",
          query: { redirect: current.fullPath, expired: "1" },
        });
      }
    }
  } catch {
    // Store/router unavailable (e.g. unit tests) — just propagate the error.
  }
  return Promise.reject(err);
}

client.interceptors.response.use(
  (res) => res,
  async (err: AxiosError) => {
    if (shouldAttemptRefresh(err)) {
      const config = err.config as InternalAxiosRequestConfig & { _retry?: boolean };
      config._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return client(config);
      }
    } else if (err.response?.status !== 401) {
      return Promise.reject(err);
    }
    return handleUnauthorized(err);
  },
);

export default client;
