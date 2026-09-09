import { z } from "zod";

const envSchema = z.object({
  /** Missing and empty values both count as unset. */
  VITE_API_URL: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim();
      return trimmed ? trimmed : undefined;
    })
    .pipe(z.string().url("VITE_API_URL must be a valid URL").optional()),
  VITE_USE_MOCK_AUTH: z.enum(["true", "false"]).optional(),
});

function readRawEnv(): { VITE_API_URL?: string; VITE_USE_MOCK_AUTH?: string } {
  const env = import.meta.env as Record<string, string | undefined>;
  return {
    VITE_API_URL: env.VITE_API_URL,
    VITE_USE_MOCK_AUTH: env.VITE_USE_MOCK_AUTH,
  };
}

/**
 * Validated environment, parsed once at startup. Throws immediately on
 * invalid values (fail-fast) instead of misbehaving at runtime.
 */
export const appEnv = (() => {
  const parsed = envSchema.parse(readRawEnv());
  return {
    apiUrl: parsed.VITE_API_URL,
    useMockAuth: parsed.VITE_USE_MOCK_AUTH as "true" | "false" | undefined,
  };
})();

/** Mock mode is ON unless explicitly disabled or a real API URL is set. */
export function isMockAuth(): boolean {
  if (appEnv.useMockAuth === "false") return false;
  if (appEnv.useMockAuth === "true") return true;
  return !appEnv.apiUrl;
}
