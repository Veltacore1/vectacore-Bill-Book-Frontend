import { expect, test } from "@playwright/test";
import { attachConsoleErrorCollector, clickSidebar, ensureWorkspace, filterConsoleErrors } from "./helpers";

test.describe("Purchases mirror-flow", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("item -> supplier party -> purchase invoice -> payment out -> dashboard -> reports", async ({ page }) => {
    test.setTimeout(120_000);
    const consoleErrors = attachConsoleErrorCollector(page);
    await ensureWorkspace(page);

    const stamp = Date.now();
    const itemName = `E2E Purchase Item ${stamp}`;
    const supplierName = `E2E Purchase Supplier ${stamp}`;

    // --- Create Item (stock isn't required - purchase adds it) ---
    await clickSidebar(page, "Items");
    await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Item" }).click();
    const itemDialog = page.getByRole("dialog", { name: "Create Item" });
    await itemDialog.waitFor({ timeout: 5_000 });
    await itemDialog.getByRole("textbox", { name: "Item Name" }).fill(itemName);
    await itemDialog.getByRole("textbox", { name: /Sales Price/ }).fill("1500");
    await itemDialog.getByRole("button", { name: "Save Item" }).click();
    await expect(itemDialog).toBeHidden({ timeout: 10_000 });

    // --- Create Supplier Party ---
    await clickSidebar(page, "Parties");
    await expect(page.getByRole("heading", { name: "Parties", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Party", exact: true }).click();
    const partyModalTitle = page.getByText("Register Customer / Supplier Ledger");
    await partyModalTitle.waitFor({ timeout: 5_000 });
    const partyModal = page.locator(".modal-box");
    const partyTextboxes = partyModal.getByRole("textbox");
    await partyTextboxes.nth(0).fill(supplierName);
    await partyTextboxes.nth(1).fill("9876500001");
    await partyModal.locator("select").selectOption({ label: "Supplier (Payable)" });
    await partyModal.getByRole("button", { name: "Save Account" }).click();
    await expect(partyModalTitle).toBeHidden({ timeout: 10_000 });

    // --- Create Purchase Invoice referencing both ---
    await clickSidebar(page, "Purchases");
    await expect(page.getByRole("heading", { name: "Purchase Invoices", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.locator("table tbody tr").first().waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Purchase Invoice" }).click();
    await expect(page.getByRole("heading", { name: "Create Purchase Invoice", exact: true })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("combobox", { name: "Supplier Name" }).selectOption({ label: supplierName });
    const itemSelect = page.getByRole("combobox", { name: "Item Name" });
    const itemOptionValue = await itemSelect.locator("option", { hasText: itemName }).first().getAttribute("value");
    await itemSelect.selectOption(itemOptionValue!);
    await page.getByRole("spinbutton", { name: "Quantity" }).fill("5");
    // The new item has no purchase_price set, so Amount auto-fills to 0 -
    // set it explicitly so the invoice total is non-zero.
    await page.getByRole("spinbutton", { name: "Amount" }).fill("5000");
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: "Save Purchase Invoice" }).click();
    await expect(page.getByRole("heading", { name: "Create Purchase Invoice", exact: true })).toBeHidden({ timeout: 15_000 });

    // --- Record Payment Out against the new supplier ---
    // "Purchases" is already expanded from the earlier navigation - clicking
    // it again here would collapse the submenu instead of re-expanding it.
    await clickSidebar(page, "Payment Out");
    await expect(page.getByRole("heading", { name: "Payment Out", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.locator("table tbody tr").first().waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Payment Out" }).click();
    await expect(page.getByRole("heading", { name: "Create Payment Out", exact: true })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("combobox", { name: "Supplier Name" }).selectOption({ label: supplierName });
    await page.waitForTimeout(500); // let "Settle Against" repopulate for the selected supplier
    await page.getByRole("spinbutton", { name: "Amount Paid" }).fill("500");
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: "Save Payment Voucher" }).click();
    await expect(page.getByRole("heading", { name: "Create Payment Out", exact: true })).toBeHidden({ timeout: 10_000 });

    // --- Dashboard reflects the new purchase and payment ---
    await clickSidebar(page, "Dashboard");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("cell", { name: supplierName }).first()).toBeVisible({ timeout: 15_000 });

    // --- Reports reflect it (Party Ledger) ---
    await clickSidebar(page, "Reports");
    await expect(page.getByRole("heading", { name: "Reports", exact: true })).toBeVisible({ timeout: 15_000 });
    const partyFilter = page.getByRole("combobox", { name: "Party filter" });
    await expect(partyFilter.locator("option", { hasText: supplierName })).toHaveCount(1, { timeout: 15_000 });
    await partyFilter.selectOption({ label: supplierName });
    await page.getByRole("button", { name: "Party Ledger" }).click();
    await expect(page.getByRole("cell", { name: supplierName }).first()).toBeVisible({ timeout: 15_000 });

    const errors = filterConsoleErrors(consoleErrors);
    expect(errors, `Console errors: ${errors.join(" | ")}`).toEqual([]);
  });
});
