import { expect, test } from "@playwright/test";
import { attachConsoleErrorCollector, clickSidebar, ensureWorkspace, filterConsoleErrors } from "./helpers";

test.describe("Core billing loop", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("login -> item -> party -> sales invoice -> payment in -> dashboard -> reports", async ({ page }) => {
    test.setTimeout(120_000);
    const consoleErrors = attachConsoleErrorCollector(page);
    await ensureWorkspace(page);

    const stamp = Date.now();
    const itemName = `E2E Loop Item ${stamp}`;
    const partyName = `E2E Loop Party ${stamp}`;

    // --- Create Item ---
    await clickSidebar(page, "Items");
    await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Item" }).click();
    const itemDialog = page.getByRole("dialog", { name: "Create Item" });
    await itemDialog.waitFor({ timeout: 5_000 });
    await itemDialog.getByRole("textbox", { name: "Item Name" }).fill(itemName);
    await itemDialog.getByRole("textbox", { name: /Sales Price/ }).fill("1500");
    await itemDialog.getByRole("textbox", { name: /Opening Stock/ }).fill("10");
    await itemDialog.getByRole("button", { name: "Save Item" }).click();
    await expect(itemDialog).toBeHidden({ timeout: 10_000 });

    // --- Create Party ---
    await clickSidebar(page, "Parties");
    await expect(page.getByRole("heading", { name: "Parties", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Party", exact: true }).click();
    const partyModalTitle = page.getByText("Register Customer / Supplier Ledger");
    await partyModalTitle.waitFor({ timeout: 5_000 });
    const partyModal = page.locator(".modal-box");
    const partyTextboxes = partyModal.getByRole("textbox");
    await partyTextboxes.nth(0).fill(partyName);
    await partyTextboxes.nth(1).fill("9876500000");
    await partyModal.getByRole("button", { name: "Save Account" }).click();
    await expect(partyModalTitle).toBeHidden({ timeout: 10_000 });

    // --- Create Sales Invoice referencing both ---
    await clickSidebar(page, "Sales", "Sales Invoices");
    await expect(page.getByRole("heading", { name: "Sales Invoices", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Sales Invoice" }).click();
    await expect(page.getByRole("heading", { name: "Create Sales Invoice", exact: true })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("combobox").first().selectOption({ label: partyName });

    const itemSelect = page.getByRole("combobox", { name: "Item" });
    const itemOptionValue = await itemSelect.locator("option", { hasText: itemName }).first().getAttribute("value");
    await itemSelect.selectOption(itemOptionValue!);
    await page.getByRole("button", { name: "Add Selected Item" }).click();
    await expect(page.getByText("SUBTOTAL")).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Create Sales Invoice", exact: true })).toBeHidden({ timeout: 15_000 });

    // --- Record Payment In against the new party ---
    await clickSidebar(page, "Sales", "Payment In");
    await expect(page.getByRole("heading", { name: "Payment In", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Payment In" }).click();
    await expect(page.getByRole("heading", { name: "Create Payment In", exact: true })).toBeVisible({ timeout: 5_000 });
    await page.getByRole("combobox", { name: "Party Name" }).selectOption({ label: partyName });
    await page.waitForTimeout(500); // let "Settle Against" repopulate for the selected party
    await page.getByRole("spinbutton", { name: "Amount Received" }).fill("500");
    await page.getByRole("button", { name: "Save Payment Receipt" }).click();
    await expect(page.getByRole("heading", { name: "Create Payment In", exact: true })).toBeHidden({ timeout: 10_000 });

    // --- Dashboard reflects the new invoice and payment ---
    await clickSidebar(page, "Dashboard");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("cell", { name: partyName }).first()).toBeVisible({ timeout: 15_000 });

    // --- Reports reflect it (Party Ledger) ---
    await clickSidebar(page, "Reports");
    await expect(page.getByRole("heading", { name: "Reports", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("combobox", { name: "Party filter" }).selectOption({ label: partyName });
    await page.getByRole("button", { name: "Party Ledger" }).click();
    await expect(page.getByRole("cell", { name: partyName }).first()).toBeVisible({ timeout: 15_000 });

    const errors = filterConsoleErrors(consoleErrors);
    expect(errors, `Console errors: ${errors.join(" | ")}`).toEqual([]);
  });
});
