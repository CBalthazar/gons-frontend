import type { AxiosResponse } from "axios";
import client from "@/api/client";
import { getAccessToken } from "@/api/accessToken";
import { isMockAuth } from "@/config/env";
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from "@/types/auth";

export { isMockAuth };

/**
 * DEV-only mock backend. Dynamically imported so `mocks/authMock` (fake DB,
 * seeded passwords) never ships in the production bundle — the real-backend
 * path below is all that remains once mock mode is off.
 */
async function mockBackend() {
  return import("@/mocks/authMock");
}

function toAxiosResponse<T>(data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {},
  } as AxiosResponse<T>;
}

function toApiError(err: unknown): unknown {
  // Normalize mock errors to the axios error shape the store already handles.
  if (err instanceof Error && "status" in err) {
    const status = (err as { status: number }).status;
    return { response: { status, data: { message: err.message } }, message: err.message };
  }
  return err;
}

export async function login(payload: LoginPayload): Promise<AxiosResponse<AuthResponse>> {
  if (isMockAuth()) {
    try {
      const { mockLogin } = await mockBackend();
      const data = await mockLogin(payload.identifier, payload.password);
      return toAxiosResponse(data);
    } catch (err) {
      throw toApiError(err);
    }
  }
  return client.post<AuthResponse>("/auth/login", {
    identifier: payload.identifier,
    password: payload.password,
  });
}

export async function register(
  payload: RegisterPayload,
): Promise<AxiosResponse<AuthResponse>> {
  if (isMockAuth()) {
    try {
      const { mockRegister } = await mockBackend();
      const data = await mockRegister(payload);
      return toAxiosResponse(data);
    } catch (err) {
      throw toApiError(err);
    }
  }
  return client.post<AuthResponse>("/auth/register", payload);
}

export async function fetchMe(): Promise<AxiosResponse<User>> {
  if (isMockAuth()) {
    const token = getAccessToken() ?? "";
    try {
      const { mockMe } = await mockBackend();
      const user = await mockMe(token);
      return toAxiosResponse(user);
    } catch (err) {
      throw toApiError(err);
    }
  }
  return client.get<User>("/auth/me");
}

/**
 * Rotating refresh: the httpOnly cookie is sent automatically
 * (withCredentials). Returns a fresh short-lived access token.
 */
export async function refreshSession(): Promise<AxiosResponse<AuthResponse>> {
  if (isMockAuth()) {
    try {
      const { mockRefresh } = await mockBackend();
      const data = await mockRefresh();
      return toAxiosResponse(data);
    } catch (err) {
      throw toApiError(err);
    }
  }
  return client.post<AuthResponse>("/auth/refresh");
}

export async function logoutRequest(): Promise<void> {
  if (isMockAuth()) {
    const { mockLogout } = await mockBackend();
    await mockLogout();
    return;
  }
  try {
    await client.post("/auth/logout");
  } catch {
    // Logout is best-effort: client state is cleared regardless.
  }
}

/** Mock: always resolves (prevents account enumeration). Real backend sends the email. */
export async function requestPasswordReset(_email: string): Promise<void> {
  if (isMockAuth()) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return;
  }
  await client.post("/auth/forgot-password", { email: _email });
}
