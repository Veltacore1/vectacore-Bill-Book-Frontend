import { expect, type Page } from "@playwright/test";

export async function restoreMainNavigation(page: Page) {
  await exitPosIfNeeded(page);
  const mainNav = page.getByRole("complementary", { name: "Main navigation" });
  if (await mainNav.isVisible().catch(() => false)) {
    return;
  }
  const backBtn = page.getByRole("button", { name: /Back to Dashboard/i });
  if (await backBtn.isVisible().catch(() => false)) {
    await backBtn.click();
    await expect(mainNav).toBeVisible({ timeout: 15_000 });
  }
}

export async function ensureWorkspace(page: Page) {
  await page.goto("/");
  await restoreMainNavigation(page);
  const dashboard = page.getByRole("heading", { name: "Dashboard", exact: true });
  if (await dashboard.isVisible().catch(() => false)) {
    return;
  }
  const loginButton = page.getByRole("button", { name: "Login" });
  if (await loginButton.isVisible().catch(() => false)) {
    await loginButton.click();
  }
  const demoButton = page.getByRole("button", { name: "Try the CSM SILKS demo" });
  if (await demoButton.isVisible().catch(() => false)) {
    await demoButton.click();
  }
  await expect(dashboard).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /To Collect/ })).toBeVisible({ timeout: 20_000 });
}

export function attachConsoleErrorCollector(page: Page) {
  const errors: string[] = [];
  page.on("console", message => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", error => {
    errors.push(error.message);
  });
  return errors;
}

export async function exitPosIfNeeded(page: Page) {
  const exitPos = page.getByRole("button", { name: /Exit POS/i });
  if (await exitPos.isVisible().catch(() => false)) {
    await exitPos.click();
    await expect(page.getByRole("complementary", { name: "Main navigation" })).toBeVisible({ timeout: 15_000 });
  }
}

export async function clickSidebar(page: Page, ...labels: (string | RegExp)[]) {
  await restoreMainNavigation(page);
  const sidebar = page.getByRole("complementary", { name: "Main navigation" });
  for (const label of labels) {
    const button = typeof label === "string"
      ? sidebar.getByRole("button", { name: label, exact: true })
      : sidebar.getByRole("button", { name: label });
    await button.scrollIntoViewIfNeeded();
    await button.click();
  }
}

export async function selectItemWithStock(page: Page) {
  const itemSelect = page.getByRole("combobox", { name: "Item" });
  const options = itemSelect.locator("option");
  const count = await options.count();
  for (let index = 0; index < count; index += 1) {
    const label = (await options.nth(index).textContent()) ?? "";
    if (label && !label.includes("· 0 PCS")) {
      await itemSelect.selectOption({ index });
      return label;
    }
  }
  throw new Error("No stocked items available for invoice E2E test.");
}

export type ScreenRoute = {
  name: string;
  clicks: (string | RegExp)[];
  heading: string | RegExp;
};

export const APP_SCREENS: ScreenRoute[] = [
  { name: "Dashboard", clicks: [], heading: "Dashboard" },
  { name: "Parties", clicks: ["Parties"], heading: "Parties" },
  { name: "SharedLedger", clicks: ["Parties", "SharedLedger New"], heading: "SharedLedger" },
  { name: "Items Inventory", clicks: ["Items"], heading: "Items" },
  { name: "Godown", clicks: ["Items", "Godown (Warehouse)"], heading: "Godown (Warehouse)" },
  { name: "Sales Invoices", clicks: ["Sales", "Sales Invoices"], heading: "Sales Invoices" },
  { name: "Quotation", clicks: ["Sales", "Quotation / Estimate"], heading: "Quotation / Estimate" },
  { name: "Payment In", clicks: ["Sales", "Payment In"], heading: "Payment In" },
  { name: "Sales Return", clicks: ["Sales", "Sales Return"], heading: "Sales Return" },
  { name: "Credit Note", clicks: ["Sales", "Credit Note"], heading: "Credit Note" },
  { name: "Delivery Challan", clicks: ["Sales", "Delivery Challan"], heading: "Delivery Challan" },
  { name: "Proforma Invoice", clicks: ["Sales", "Proforma Invoice"], heading: "Proforma Invoice" },
  { name: "Purchase Invoices", clicks: ["Purchases", "Purchase Invoices"], heading: "Purchase Invoices" },
  { name: "Payment Out", clicks: ["Purchases", "Payment Out"], heading: "Payment Out" },
  { name: "Purchase Return", clicks: ["Purchases", "Purchase Return"], heading: "Purchase Return" },
  { name: "Debit Note", clicks: ["Purchases", "Debit Note"], heading: "Debit Note" },
  { name: "Purchase Orders", clicks: ["Purchases", "Purchase Orders"], heading: "Purchase Orders" },
  { name: "Reports", clicks: ["Reports"], heading: "Reports" },
  { name: "Cash and Bank", clicks: ["Cash & Bank"], heading: "Cash and Bank" },
  { name: "E-Invoicing", clicks: ["E-Invoicing"], heading: "e-Invoicing" },
  { name: "Automated Bills", clicks: ["Automated Bills"], heading: "Automated Bills" },
  { name: "Expenses", clicks: ["Expenses"], heading: "Expenses" },
  { name: "POS Billing", clicks: ["POS Billing"], heading: "POS Billing" },
  { name: "Staff Attendance", clicks: ["Staff Attendance & Payroll"], heading: "Staff Attendance & Payroll" },
  { name: "Manage Users", clicks: ["Manage Users"], heading: "Manage Users" },
  { name: "Online Orders", clicks: ["Online Orders"], heading: "Online Orders" },
  { name: "SMS Marketing", clicks: ["SMS Marketing"], heading: "SMS Marketing" },
  { name: "Settings", clicks: ["Settings"], heading: "Invoice Settings" },
];

export function filterConsoleErrors(errors: string[]) {
  return errors.filter(
    text => !text.includes("React DevTools") && !text.includes("favicon")
  );
}
