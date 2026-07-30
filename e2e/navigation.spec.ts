import { expect, test } from "@playwright/test";
import { APP_SCREENS, attachConsoleErrorCollector, clickSidebar, ensureWorkspace, filterConsoleErrors } from "./helpers";

test.describe("Sidebar navigation — every screen loads", () => {
  test("all 28 screens in one authenticated session", async ({ page }) => {
    test.setTimeout(240_000);
    const consoleErrors = attachConsoleErrorCollector(page);
    await ensureWorkspace(page);

    const failures: string[] = [];

    for (const screen of APP_SCREENS) {
      if (screen.clicks.length) {
        await clickSidebar(page, ...screen.clicks);
      } else {
        await page.getByRole("complementary", { name: "Main navigation" }).getByRole("button", { name: "Dashboard", exact: true }).click();
      }

      try {
        await expect(page.getByRole("heading", { name: screen.heading, exact: true })).toBeVisible({ timeout: 15_000 });
      } catch {
        failures.push(screen.name);
      }
    }

    const errors = filterConsoleErrors(consoleErrors);
    expect(errors, `Console errors: ${errors.join(" | ")}`).toEqual([]);
    expect(failures, `Screens that failed to load: ${failures.join(", ")}`).toEqual([]);
  });
});
