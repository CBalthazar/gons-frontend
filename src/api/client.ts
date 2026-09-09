// api/client.ts — shared axios instance with Bearer injection + 401 handling.
import axios from "axios";
import { appEnv } from "@/config/env";

export const AUTH_TOKEN_KEY = "gons.auth.token";

const client = axios.create({
  baseURL: appEnv.apiUrl ?? "/api",
  timeout: 10000,
});

client.interceptors.request.use((config) => {
  // Read straight from storage (not the Pinia store) to avoid a
  // store -> api -> client -> store circular import.
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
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
    }
    return Promise.reject(err);
  },
);

export default client;
