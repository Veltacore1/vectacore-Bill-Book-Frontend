import { expect, test } from "@playwright/test";
import { ensureWorkspace } from "./helpers";

test.describe("Authentication", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("demo login shows dashboard", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open CSM SILKS demo" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 20_000 });
  });

  test("logout returns to onboarding", async ({ page }) => {
    await ensureWorkspace(page);
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("heading", { name: /Run every textile counter/i })).toBeVisible({ timeout: 10_000 });
  });
});
