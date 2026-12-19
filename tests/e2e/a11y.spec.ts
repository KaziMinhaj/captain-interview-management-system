import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { login, loginOk } from "./helpers";

// NFR-ACC-1: no serious or critical WCAG 2.1 A/AA violations on the main screens.
const scan = async (page: import("@playwright/test").Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.filter((v) =>
    ["serious", "critical"].includes(v.impact ?? ""),
  );

test("login page", async ({ page }) => {
  await page.goto("/login");
  expect(await scan(page)).toEqual([]);
});

test("main screens for a recruiter", async ({ page }) => {
  await loginOk(page, "recruiter");
  for (const path of ["/", "/candidates/new", "/waiting", "/jobs"]) {
    await page.goto(path);
    expect(await scan(page), path).toEqual([]);
  }
});

test("admin screens", async ({ page }) => {
  await login(page, "admin");
  for (const path of ["/admin/users", "/admin/lists", "/admin/audit"]) {
    await page.goto(path);
    expect(await scan(page), path).toEqual([]);
  }
});
