import { expect, test } from "@playwright/test";
import { ensureWorkspace } from "./helpers";

test.describe("Authentication", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("demo login shows dashboard", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Login" }).click();
    await page.getByRole("button", { name: "Try the CSM SILKS demo" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 20_000 });
  });

  test("logout returns to onboarding", async ({ page }) => {
    await ensureWorkspace(page);
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("heading", { name: /Your Business/i, level: 1 })).toBeVisible({ timeout: 10_000 });
  });
});
