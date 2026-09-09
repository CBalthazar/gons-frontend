import { computed, ref } from "vue";
import { defineStore } from "pinia";
import axios from "axios";
import { AUTH_TOKEN_KEY } from "@/api/client";
import { fetchMe, login as apiLogin, logoutRequest, register as apiRegister } from "@/api/auth";
import type { LoginPayload, RegisterPayload, Role, User } from "@/types/auth";
import { canModerate, canUpload, hasRole } from "@/domain/authorization";

const USER_KEY = "gons.auth.user";

export type AuthStatus = "idle" | "loading" | "authenticated" | "guest";

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function extractMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (err.message) return err.message;
  }
  // Normalized mock errors carry { response: { data: { message } } }.
  const maybe = err as { response?: { data?: { message?: string } }; message?: string };
  if (maybe?.response?.data?.message) return maybe.response.data.message as string;
  if (maybe?.message) return maybe.message;
  return fallback;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<User | null>(readStoredUser());
  const token = ref<string | null>(localStorage.getItem(AUTH_TOKEN_KEY));
  const status = ref<AuthStatus>("idle");
  const error = ref<string | null>(null);

  const isAuthenticated = computed(() => status.value === "authenticated" && !!user.value && !!token.value);
  const isSeller = computed(() => hasRole(user.value, "seller", "admin"));
  const canUploadModels = computed(() => canUpload(user.value));
  const canAccessModeration = computed(() => canModerate(user.value));

  function persist(nextUser: User | null, nextToken: string | null): void {
    user.value = nextUser;
    token.value = nextToken;
    if (nextToken) localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
    if (nextUser) localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    else localStorage.removeItem(USER_KEY);
  }

  function hasAnyRole(...required: Role[]): boolean {
    return hasRole(user.value, ...required);
  }

  async function login(payload: LoginPayload): Promise<boolean> {
    status.value = "loading";
    error.value = null;
    try {
      const res = await apiLogin(payload);
      persist(res.data.user, res.data.accessToken);
      status.value = "authenticated";
      return true;
    } catch (err) {
      error.value = extractMessage(err, "Login failed. Please try again.");
      status.value = "guest";
      return false;
    }
  }

  async function register(payload: RegisterPayload): Promise<boolean> {
    status.value = "loading";
    error.value = null;
    try {
      const res = await apiRegister(payload);
      persist(res.data.user, res.data.accessToken);
      status.value = "authenticated";
      return true;
    } catch (err) {
      error.value = extractMessage(err, "Registration failed. Please try again.");
      status.value = "guest";
      return false;
    }
  }

  async function logout(): Promise<void> {
    try {
      await logoutRequest();
    } finally {
      persist(null, null);
      status.value = "guest";
      error.value = null;
    }
  }

  /** Called once at startup: restores session from stored token via /auth/me. */
  async function init(): Promise<void> {
    if (!token.value) {
      user.value = null;
      status.value = "guest";
      return;
    }
    status.value = "loading";
    try {
      const res = await fetchMe();
      persist(res.data, token.value);
      status.value = "authenticated";
    } catch {
      persist(null, null);
      status.value = "guest";
    }
  }

  function clearError(): void {
    error.value = null;
  }

  return {
    user,
    token,
    status,
    error,
    isAuthenticated,
    isSeller,
    canUploadModels,
    canAccessModeration,
    hasAnyRole,
    login,
    register,
    logout,
    init,
    clearError,
  };
});
