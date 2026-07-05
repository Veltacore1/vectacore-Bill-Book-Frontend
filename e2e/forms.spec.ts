import { expect, test } from "@playwright/test";
import { attachConsoleErrorCollector, clickSidebar, ensureWorkspace, filterConsoleErrors } from "./helpers";

test.describe("Form and action flows", () => {
  test.beforeEach(async ({ page }) => {
    await ensureWorkspace(page);
  });

  test("parties create modal opens and accepts input", async ({ page }) => {
    await clickSidebar(page, "Parties");
    await page.getByRole("button", { name: "Create Party" }).click();
    await expect(page.getByText("Register Customer / Supplier Ledger")).toBeVisible({ timeout: 10_000 });
    await page.locator(".modal-body .form-input").first().fill("E2E Test Customer");
    await page.locator(".modal-body .form-input").nth(1).fill("919876543210");
  });

  test("items create modal opens", async ({ page }) => {
    await clickSidebar(page, "Items");
    await page.getByRole("button", { name: "Create Item" }).first().click();
    await expect(page.getByRole("heading", { name: "Create Item" })).toBeVisible({ timeout: 10_000 });
  });

  test("reports list renders seeded data groups", async ({ page }) => {
    await clickSidebar(page, "Reports");
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(page.locator(".reports-group, .report-list-group").first()).toBeVisible({ timeout: 15_000 });
  });

  test("settings invoice tab shows save control", async ({ page }) => {
    await clickSidebar(page, "Settings");
    await expect(page.getByRole("heading", { name: "Invoice Settings" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Save/i }).first()).toBeVisible();
  });

  test("quick create menu opens from sidebar", async ({ page }) => {
    await page.getByRole("button", { name: "Open create menu" }).click();
    await expect(page.getByRole("menuitem", { name: "Sales Invoice" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Quotation / Estimate" })).toBeVisible();
  });

  test("dashboard checklist navigates to payment in", async ({ page }) => {
    const consoleErrors = attachConsoleErrorCollector(page);
    await page.getByRole("button", { name: /Collect pending receivables/i }).click();
    await expect(page.getByRole("heading", { name: "Payment In" })).toBeVisible({ timeout: 15_000 });
    expect(filterConsoleErrors(consoleErrors)).toEqual([]);
  });
});
