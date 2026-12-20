import "dotenv/config";
import argon2 from "argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Creates test users and one open position for the Playwright suite.
 * Refuses to run unless DATABASE_URL is a LOCAL database, so test accounts
 * with known passwords never reach a shared or production database.
 */
const url = process.env.DATABASE_URL ?? "";
const host = url ? new URL(url).hostname : "";
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
  console.error(`Refusing to seed test users: DATABASE_URL host is "${host}", not localhost.`);
  process.exit(1);
}

export const E2E_PASSWORD = "E2e-Test-Pass-2026!";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const USERS = [
  { email: "e2e-admin@example.test", name: "E2E Admin", role: "ADMIN" },
  { email: "e2e-recruiter@example.test", name: "E2E Recruiter", role: "RECRUITER" },
  { email: "e2e-manager@example.test", name: "E2E Manager", role: "HIRING_MANAGER" },
  { email: "e2e-interviewer@example.test", name: "E2E Interviewer", role: "INTERVIEWER" },
] as const;

async function main() {
  const passwordHash = await argon2.hash(E2E_PASSWORD);
  const roleId = async (key: string) => (await db.role.findUniqueOrThrow({ where: { key } })).id;
  for (const { role, ...u } of USERS) {
    await db.user.upsert({
      where: { email: u.email },
      update: { passwordHash, status: "ACTIVE", failedLogins: 0, lockedUntil: null, mustChangePassword: false },
      create: { ...u, roleId: await roleId(role), passwordHash, status: "ACTIVE" },
    });
  }
  // A user who must change the password at first sign-in.
  await db.user.upsert({
    where: { email: "e2e-forced@example.test" },
    update: { passwordHash, status: "ACTIVE", mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    create: { email: "e2e-forced@example.test", name: "E2E Forced", roleId: await roleId("RECRUITER"), passwordHash, status: "ACTIVE", mustChangePassword: true },
  });
  const template = await db.pipelineTemplate.findFirstOrThrow({ where: { isDefault: true } });
  const manager = await db.user.findUniqueOrThrow({ where: { email: "e2e-manager@example.test" } });
  const existing = await db.job.findFirst({ where: { title: "E2E Engineer" } });
  if (!existing) {
    await db.job.create({ data: { title: "E2E Engineer", status: "OPEN", pipelineTemplateId: template.id, hiringManagerId: manager.id } });
  }
  console.log("E2E users and position ready.");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
