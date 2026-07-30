import { chromium, expect, type FullConfig } from "@playwright/test";

const authFile = "e2e/.auth/demo.json";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5174";

export default async function globalSetup(_config: FullConfig) {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto(baseURL);
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("button", { name: "Try the CSM SILKS demo" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 30_000 });

  await page.context().storageState({ path: authFile });
  await browser.close();
}
