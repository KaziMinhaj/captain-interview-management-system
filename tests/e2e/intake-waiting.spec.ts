import { expect, test } from "@playwright/test";
import { addCandidate, loginOk, pdf, unique } from "./helpers";

test.beforeEach(async ({ page }) => loginOk(page, "recruiter"));

test("add a candidate with a CV, then find them by a word inside the CV", async ({ page }) => {
  const name = unique("Intake CV");
  const word = "zebracorn" + Date.now().toString(36);
  await addCandidate(page, { name, phone: "0303" + Math.floor(1e6 + Math.random() * 9e6), cv: pdf(`Skilled in ${word} engineering`) });
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("cv.pdf").first()).toBeVisible();

  await page.goto(`/?q=${word}`);
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("a phone number in another format is caught as a duplicate and the CV is added to the same profile", async ({ page }) => {
  const name = unique("Dup Person");
  const tail = String(Math.floor(1e6 + Math.random() * 9e6));
  await addCandidate(page, { name, phone: `0300 ${tail}` });
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const profile = page.url();

  await addCandidate(page, { name: name + " again", phone: `+92-300-${tail}` });
  await expect(page.getByText("may already be in the system")).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`Add this CV to ${name}`) }).click();
  await expect(page).toHaveURL(profile);
  await expect(page.getByRole("heading", { name: "Applications" })).toBeVisible();
  await expect(page.locator("#app-h + ul > li")).toHaveCount(2);
});

test("rejecting needs a reason and a comment; waiting list needs a comment", async ({ page }) => {
  const name = unique("Status Rules");
  await addCandidate(page, { name, phone: "0304" + Math.floor(1e6 + Math.random() * 9e6) });
  await page.getByLabel("Change status").selectOption({ label: "Rejected" });
  await page.getByRole("button", { name: "Move" }).click(); // browser validation blocks: reason is required
  await expect(page.getByRole("heading", { name: "Applications" })).toBeVisible();
  await expect(page.locator("#app-h + ul")).toContainText("Applied");

  await page.getByLabel("Change status").selectOption({ label: "Waiting list" });
  await page.getByLabel(/Comment/).fill("Budget on hold until Q2");
  await page.getByLabel("Follow-up date").fill("2020-01-01");
  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByText("Moved to Waiting list.")).toBeVisible();
});

test("waiting list shows the candidate, due follow-up is flagged, and reactivate creates a new application", async ({ page }) => {
  const name = unique("Wait Reactivate");
  await addCandidate(page, { name, phone: "0305" + Math.floor(1e6 + Math.random() * 9e6) });
  await page.getByLabel("Change status").selectOption({ label: "Waiting list" });
  await page.getByLabel(/Comment/).fill("Good profile, no opening now");
  await page.getByLabel("Follow-up date").fill("2020-01-01");
  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByText("Moved to Waiting list.")).toBeVisible();

  await page.goto("/waiting?due=1");
  await expect(page.getByRole("link", { name })).toBeVisible();

  await page.getByRole("link", { name }).click();
  await page.getByLabel("Reactivate for position").selectOption({ label: "E2E Engineer" });
  await page.getByRole("button", { name: /Reactivate/ }).click();
  await expect(page.getByText("Reactivated as a new application dated today.")).toBeVisible();
  await expect(page.locator("#app-h + ul > li")).toHaveCount(2);

  await page.goto("/waiting");
  await expect(page.getByRole("link", { name })).toHaveCount(0);
});

test("remarks cannot be edited and a newer CV keeps the older one", async ({ page }) => {
  const name = unique("Remark Doc");
  await addCandidate(page, { name, phone: "0306" + Math.floor(1e6 + Math.random() * 9e6), cv: pdf("first cv") });
  await page.getByLabel("Remark", { exact: true }).fill("Called, will send portfolio");
  await page.getByRole("button", { name: "Add remark" }).click();
  await expect(page.getByText("Called, will send portfolio")).toBeVisible();
  await expect(page.getByRole("button", { name: /edit|delete/i })).toHaveCount(0);

  await page.locator("#doc-h ~ div input[type=file]").first().setInputFiles({ name: "cv-v2.pdf", mimeType: "application/pdf", buffer: pdf("second cv") });
  await expect(page.getByText("cv-v2.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Add to profile" }).click();
  await expect(page.getByText(/file\(s\) added/)).toBeVisible();
  await expect(page.locator("#doc-h + ul > li")).toHaveCount(2);
});

test("a file that is not really a PDF is rejected", async ({ page }) => {
  await page.goto("/candidates/new");
  await page.getByLabel("Name *").fill(unique("Fake Pdf"));
  await page.getByLabel("Phone").fill("0307" + Math.floor(1e6 + Math.random() * 9e6));
  await page.getByLabel("Position applied for *").selectOption({ label: "E2E Engineer" });
  await page.locator("input[type=file]").first().setInputFiles({ name: "evil.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a pdf at all") });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("does not look like a real PDF");
});
