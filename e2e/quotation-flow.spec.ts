import { expect, test } from "@playwright/test";
import { attachConsoleErrorCollector, clickSidebar, ensureWorkspace, filterConsoleErrors } from "./helpers";

test.describe("Quotation / Estimate", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("create quotation with GST-inclusive total, convert to invoice", async ({ page }) => {
    test.setTimeout(120_000);
    const consoleErrors = attachConsoleErrorCollector(page);
    await ensureWorkspace(page);

    const stamp = Date.now();
    const itemName = `E2E Quote Item ${stamp}`;
    const partyName = `E2E Quote Party ${stamp}`;

    // --- Create a 5%-GST item ---
    await clickSidebar(page, "Items");
    await expect(page.getByRole("heading", { name: "Items", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Item" }).click();
    const itemDialog = page.getByRole("dialog", { name: "Create Item" });
    await itemDialog.waitFor({ timeout: 5_000 });
    await itemDialog.getByRole("textbox", { name: "Item Name" }).fill(itemName);
    await itemDialog.getByRole("textbox", { name: /Sales Price/ }).fill("1000");
    await itemDialog.getByRole("textbox", { name: /Opening Stock/ }).fill("10");
    await itemDialog.getByRole("button", { name: "Save Item" }).click();
    await expect(itemDialog).toBeHidden({ timeout: 10_000 });

    // --- Create a customer party ---
    await clickSidebar(page, "Parties");
    await expect(page.getByRole("heading", { name: "Parties", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Party", exact: true }).click();
    const partyModalTitle = page.getByText("Register Customer / Supplier Ledger");
    await partyModalTitle.waitFor({ timeout: 5_000 });
    const partyModal = page.locator(".modal-box");
    const partyTextboxes = partyModal.getByRole("textbox");
    await partyTextboxes.nth(0).fill(partyName);
    await partyTextboxes.nth(1).fill("9876500002");
    await partyModal.getByRole("button", { name: "Save Account" }).click();
    await expect(partyModalTitle).toBeHidden({ timeout: 10_000 });

    // --- Create Quotation referencing both, verify GST-inclusive preview ---
    await clickSidebar(page, "Sales", "Quotation / Estimate");
    await expect(page.getByRole("heading", { name: "Quotation / Estimate", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.locator("table tbody tr").first().waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "Create Quotation" }).click();
    await expect(page.getByRole("heading", { name: "Create Quotation", exact: true })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("combobox", { name: "Party Name" }).selectOption({ label: partyName });
    const itemSelect = page.getByRole("combobox", { name: "Item Name" });
    const itemOptionValue = await itemSelect.locator("option", { hasText: itemName }).first().getAttribute("value");
    await itemSelect.selectOption(itemOptionValue!);
    await page.getByRole("spinbutton", { name: "Quantity" }).fill("1");
    await page.waitForTimeout(500);

    // Item's sales price is 1000, gst_rate 5% -> total must be 1050, not 1000.
    await expect(page.locator(".sales-register-modal-summary")).toContainText("1,050");

    await page.getByRole("button", { name: "Save Estimate" }).click();
    await expect(page.getByRole("heading", { name: "Create Quotation", exact: true })).toBeHidden({ timeout: 10_000 });

    // --- Open the new quotation and convert it to a Sales Invoice ---
    await page.locator("table tbody tr", { hasText: partyName }).first().click();
    await page.waitForTimeout(500);
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Convert to Sales Invoice" }).click();
    await page.waitForTimeout(1500);

    // --- The resulting invoice must show correct GST, not zero tax ---
    await clickSidebar(page, "Sales Invoices");
    await expect(page.getByRole("heading", { name: "Sales Invoices", exact: true })).toBeVisible({ timeout: 15_000 });
    await page.locator("table tbody tr", { hasText: partyName }).first().click();
    await page.waitForTimeout(800);
    const detailText = await page.locator("body").innerText();
    expect(detailText).toContain("1,050");

    const errors = filterConsoleErrors(consoleErrors);
    expect(errors, `Console errors: ${errors.join(" | ")}`).toEqual([]);
  });
});
