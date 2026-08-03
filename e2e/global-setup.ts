import { writeFileSync } from "fs";
import { chromium, expect, type FullConfig } from "@playwright/test";

const authFile = "e2e/.auth/demo.json";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5174";
// Must match backend AUTH_REFRESH_COOKIE_NAME (config/settings.py).
const REFRESH_COOKIE_NAME = "vastrabook_refresh";

export default async function globalSetup(_config: FullConfig) {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto(baseURL);
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("button", { name: "Try the CSM SILKS demo" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 30_000 });

  const state = await page.context().storageState();
  // Refresh tokens are single-use under ROTATE_REFRESH_TOKENS +
  // BLACKLIST_AFTER_ROTATION (server-side, config/settings.py). Every spec
  // file loads this SAME snapshot into its own fresh browser context, so
  // whichever spec happens to run first and triggers a real refresh
  // rotates it - every other spec then reuses the now-blacklisted original
  // cookie and 401s. Drop it here.
  state.cookies = state.cookies.filter(cookie => cookie.name !== REFRESH_COOKIE_NAME);
  // getAccessToken() in api/core.ts only probes token/refresh when
  // hasTenantSession() is true (checked via this marker), specifically to
  // avoid "a guaranteed 400 on every landing-page load" per its own
  // comment. Clear it so that guard actually applies here too: with no
  // refresh cookie AND no session marker, the app skips the probe and
  // goes straight to the demo-session bootstrap - zero failed requests,
  // not just a harmless one.
  for (const entry of state.origins) {
    entry.localStorage = entry.localStorage.filter(item => item.name !== "vastrabook_session_active");
  }
  writeFileSync(authFile, JSON.stringify(state, null, 2));
  await browser.close();
}
