import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

/**
 * Real-backend profile: runs e2e/auth.real.spec.ts against Fastify.
 *
 * Prerequisites (backend must already run seeded):
 *   cd ../backend && docker compose up -d postgres redis minio
 *   npm run prisma:migrate && npm run prisma:seed && npm run dev
 *
 * Usage:
 *   npx playwright test --config playwright.real.config.ts
 *
 * The web server below starts the frontend with the real API URL;
 * an already-running dev server on :4173 with the same env is reused.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /auth\.real\.spec\.ts/,
  timeout: 30 * 1000,
  expect: {
    timeout: 10000,
  },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "line",
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 4173",
    port: 4173,
    reuseExistingServer: true,
    env: {
      VITE_API_URL: "http://localhost:3000/api/v1",
      VITE_USE_MOCK_AUTH: "false",
    },
  },
});
