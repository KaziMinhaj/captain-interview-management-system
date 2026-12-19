import { expect, test } from "@playwright/test";
import { addCandidate, login, loginOk, unique } from "./helpers";

test("wrong password shows a generic error", async ({ page }) => {
  await login(page, "recruiter", "wrong-password-123");
  await expect(page.getByRole("alert")).toContainText("Incorrect email or password");
});

test("forced password change blocks the app until done", async ({ page }) => {
  await login(page, "forced");
  await expect(page.getByRole("heading", { name: "Change password" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/account\/password/);
});

test("interviewer cannot open admin pages or candidates", async ({ page, browser }) => {
  // Recruiter creates a candidate.
  const name = unique("Perm Test");
  await loginOk(page, "recruiter");
  await addCandidate(page, { name, phone: "0301" + Math.floor(1e6 + Math.random() * 9e6) });
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const profileUrl = page.url();

  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await loginOk(other, "interviewer");
  for (const path of ["/admin/users", "/admin/audit", "/jobs", "/candidates/new", "/waiting"]) {
    const res = await other.goto(path);
    expect(res?.status(), path).toBe(404);
  }
  expect((await other.goto(profileUrl))?.status()).toBe(404);
  await other.goto("/");
  await expect(other.getByText(name)).toHaveCount(0);
  await ctx.close();
});

test("hiring manager sees only candidates of their own jobs", async ({ page, browser }) => {
  const name = unique("Manager View");
  await loginOk(page, "recruiter");
  await addCandidate(page, { name, phone: "0302" + Math.floor(1e6 + Math.random() * 9e6) });
  const profileUrl = page.url();
  const ctx = await browser.newContext();
  const mgr = await ctx.newPage();
  await loginOk(mgr, "manager");
  await mgr.goto("/");
  await expect(mgr.getByText(name)).toBeVisible(); // job owned by this manager
  expect((await mgr.goto(profileUrl))?.status()).toBe(200);
  expect((await mgr.goto("/admin/users"))?.status()).toBe(404);
  await ctx.close();
});
