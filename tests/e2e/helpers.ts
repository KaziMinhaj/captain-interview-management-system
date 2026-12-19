import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2e-Test-Pass-2026!";
export const USERS = {
  admin: "e2e-admin@example.test",
  recruiter: "e2e-recruiter@example.test",
  manager: "e2e-manager@example.test",
  interviewer: "e2e-interviewer@example.test",
  forced: "e2e-forced@example.test",
} as const;

export async function login(page: Page, who: keyof typeof USERS, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(USERS[who]);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function loginOk(page: Page, who: keyof typeof USERS) {
  await login(page, who);
  await expect(page.getByRole("heading", { name: /Candidates|Change password/ })).toBeVisible();
}

/** A tiny but valid one-page PDF containing `text`. */
export function pdf(text: string) {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const stream = `BT /F1 14 Tf 50 700 Td (${text}) Tj ET`;
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = "%PDF-1.4\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out);
}

export const unique = (p: string) => `${p} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

/** Fills and submits the intake form. Returns the phone used. */
export async function addCandidate(page: Page, o: { name: string; phone: string; position?: string; cv?: Buffer; status?: string; comment?: string }) {
  await page.goto("/candidates/new");
  await page.getByLabel("Name *").fill(o.name);
  await page.getByLabel("Phone").fill(o.phone);
  await page.getByLabel("Position applied for *").selectOption({ label: o.position ?? "E2E Engineer" });
  if (o.status) await page.getByLabel("Status").selectOption({ label: o.status });
  if (o.comment) await page.getByLabel(/Comment/).fill(o.comment);
  if (o.cv) {
    await page.locator('input[type=file]').first().setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: o.cv });
    await expect(page.getByText("cv.pdf")).toBeVisible();
  }
  await page.getByRole("button", { name: "Save", exact: true }).click();
}
