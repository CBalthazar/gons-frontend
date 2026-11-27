import { test, expect } from "@playwright/test";

// See here how to get started:
// https://playwright.dev/docs/intro
test("visits the app root url", async ({ page }) => {
  await page.goto("/");
  // await page.getByRole("button", { name: "Market", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Home Page");
});

test("navigation mode switch persists and opens the 3D world", async ({
  page,
}) => {
  await page.goto("/");
  // Header uses the compact switch ("Market" / "3D" labels).
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page).toHaveURL(/\/world/);
  await expect(page.locator("canvas")).toBeVisible();
  await page.reload();
  // Persisted world preference redirects / back to /world.
  await page.goto("/");
  await expect(page).toHaveURL(/\/world/);
});

test("3D world shows bindings hint and survives turn inputs", async ({
  page,
}) => {
  await page.goto("/world");
  const canvas = page.getByTestId("world-canvas");
  await expect(canvas).toBeVisible();
  // Regression guard for the Firefox collapse bug: the canvas must have a
  // real size (the flex/min-height chain used to squash it to 0px).
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(100);
  expect(box!.height).toBeGreaterThan(100);
  // Dynamic HUD hint reflects the keymap; headless Chromium may auto-detect
  // the host (AZERTY) keyboard, so both label sets are accepted.
  await expect(page.getByText(/Move with (WASD|ZQSD) or arrows/)).toBeVisible();
  // Tapping turn keys must not crash the render loop.
  await page.keyboard.press("e");
  await page.keyboard.press("q");
  await expect(canvas).toBeVisible();
});

test("3D world rotation is observable and resettable", async ({ page }) => {
  await page.goto("/world");
  const canvas = page.getByTestId("world-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-heading", "0");
  await page.keyboard.press("e");
  await expect(canvas).toHaveAttribute("data-heading", "7");
  await page.getByRole("button", { name: "Reset view" }).click();
  await expect(canvas).toHaveAttribute("data-heading", "0");
  await expect(canvas).toBeVisible();
});

test("3D world hint follows the forced keyboard layout", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("gons.prefs.kblayout", "qwerty");
  });
  await page.goto("/world");
  await expect(page.getByText(/Move with WASD or arrows/)).toBeVisible();
  await expect(page.getByText(/tap Q\/E to turn/)).toBeVisible();
});

test("3D world avatar moves with the keyboard (frame-delta regression)", async ({
  page,
}) => {
  await page.goto("/world");
  const canvas = page.getByTestId("world-canvas");
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-position", "0.00,0.00");
  // Hold forward: with a working frame clock the avatar must leave spawn.
  await page.keyboard.down("w");
  await expect
    .poll(async () => canvas.getAttribute("data-position"), { timeout: 5000 })
    .not.toBe("0.00,0.00");
  await page.keyboard.up("w");
  await expect(canvas).toBeVisible();
});

test("model detail page renders a fixture GLB", async ({ page }) => {
  // Files are only opened for signed-in users (entitlement + audit trail), even free ones.
  await page.goto("/login");
  await page.getByLabel("Email or username").fill("buyer@gons.test");
  await page.getByLabel("Password").fill("Buyer1234");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/models/duck");
  const canvas = page.getByTestId("model-viewer-canvas");
  await expect(canvas).toBeVisible();
  // data-loaded proves a real GLB parsed and rendered under software GL.
  await expect
    .poll(async () => canvas.getAttribute("data-loaded"), { timeout: 15000 })
    .toBe("true");
  await expect(page.getByText("Rubber Duck").first()).toBeVisible();
});

test("choosing a texturing updates the price: 0.75 EUR vs 1.25 EUR (plus fee)", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email or username").fill("buyer@gons.test");
  await page.getByLabel("Password").fill("Buyer1234");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/models/fox");

  const order = page.getByRole("region", { name: "Your order" });
  // Base model alone: 0.50 + 0.30 fee floor.
  await expect(order.getByTestId("total")).toContainText(/0[.,]80/);
  await page.getByTestId("option-fox-autumn").click(); // 0.25 texturing
  await expect(order.getByText("Artists' work").locator("..")).toContainText(/0[.,]75/);
  await page.getByTestId("option-fox-painted").click(); // swaps to the 0.75 alternative
  await expect(order.getByText("Artists' work").locator("..")).toContainText(/1[.,]25/);
  await expect(page.getByTestId("option-fox-autumn")).toHaveAttribute("aria-pressed", "false");
});

test("model detail page shows an error state for unknown models", async ({
  page,
}) => {
  await page.goto("/models/does-not-exist");
  await expect(page.getByText("Model not found", { exact: true })).toBeVisible();
});

test("browse lists fixtures and links to detail pages", async ({ page }) => {
  await page.goto("/browse");
  await expect(page.getByText("Rubber Duck")).toBeVisible();
  await page.getByText("Rubber Duck").click();
  await expect(page).toHaveURL(/\/models\/duck/);
});
