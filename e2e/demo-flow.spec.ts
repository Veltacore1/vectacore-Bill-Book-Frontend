import { expect, test } from "@playwright/test";
import { clickSidebar, ensureWorkspace, selectItemWithStock } from "./helpers";

test.describe("Critical billing flow", () => {
  test.beforeEach(async ({ page }) => {
    await ensureWorkspace(page);
  });

  test("create sales invoice and open detail view", async ({ page }) => {
    await clickSidebar(page, "Sales", "Sales Invoices");
    await expect(page.getByRole("heading", { name: "Sales Invoices", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Sales Invoice" }).click();

    await expect(page.getByRole("heading", { name: "Create Sales Invoice", exact: true })).toBeVisible({ timeout: 10_000 });
    const itemSelect = page.getByRole("combobox", { name: "Item" });
    await expect(itemSelect.locator("option")).not.toHaveCount(0, { timeout: 15_000 });

    const pickedItem = await selectItemWithStock(page);
    expect(pickedItem).toBeTruthy();

    await page.getByRole("button", { name: "Add Selected Item" }).click();
    await expect(page.locator(".sales-line-items tbody tr").filter({ hasNotText: "SUBTOTAL" }).first()).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Sales Invoice #/ })).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText("unpaid")).toBeVisible();
  });
});
