import { test, expect } from "@playwright/test";

/**
 * Real-backend session suite (Fastify, rotating httpOnly refresh cookie).
 *
 * Requires a seeded backend + a frontend dev server pointed at it:
 *   cd ../backend && docker compose up -d postgres redis minio
 *   npm run prisma:migrate && npm run prisma:seed && npm run dev
 *   VITE_API_URL=http://localhost:3000/api/v1 VITE_USE_MOCK_AUTH=false npm run dev
 *   E2E_REAL=1 npx playwright test auth.real --project=chromium
 *
 * Skipped by default (mock suite covers offline development).
 */
const isReal = !!process.env.E2E_REAL;
test.skip(!isReal, "Real-backend suite needs E2E_REAL=1 with a seeded backend running.");

test("login persists across reload via refresh cookie, token never in storage", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.getByLabel(/email or username/i).fill("buyer@gons.test");
  await page.getByLabel(/^password$/i).fill("Buyer1234");
  await page.getByRole("button", { name: /^log in$/i }).click();
  await expect(page).toHaveURL("/");

  // httpOnly refresh cookie present with Lax policy.
  const cookies = await context.cookies();
  const refresh = cookies.find((c) => c.name === "gons.refresh");
  expect(refresh).toBeDefined();
  expect(refresh!.httpOnly).toBe(true);
  expect(refresh!.sameSite).toBe("Lax");

  // Access token is memory-only: nothing sensitive in storage.
  const storedToken = await page.evaluate(() => localStorage.getItem("gons.auth.token"));
  expect(storedToken).toBeNull();

  // Reload wipes memory: session must come back silently via refresh.
  await page.reload();
  await expect(page.getByText("buyer", { exact: true }).first()).toBeVisible({ timeout: 10000 });

  // Logout revokes server-side: reload after logout stays logged out.
  await page.getByRole("button", { name: /^logout$/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login/);
});
