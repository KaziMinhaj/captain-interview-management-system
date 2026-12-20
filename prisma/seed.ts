import "dotenv/config";
import argon2 from "argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, StageKind } from "../src/generated/prisma/client";
import { DEFAULT_ROLES } from "../src/lib/permissions";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const SOURCES = ["Email", "WhatsApp", "Hard copy", "Referral", "Walk-in", "Other"];

const REJECTION_REASONS = [
  "Not enough experience",
  "Skills mismatch",
  "Salary expectation too high",
  "Failed interview",
  "Candidate withdrew",
  "Position filled",
  "No response from candidate",
];

// SRS section 3: default six-stage pipeline plus terminal exits.
const STAGES: { name: string; kind: StageKind }[] = [
  { name: "Applied", kind: "ACTIVE" },
  { name: "Screening", kind: "ACTIVE" },
  { name: "Interviews", kind: "ACTIVE" },
  { name: "Decision", kind: "ACTIVE" },
  { name: "Offer", kind: "ACTIVE" },
  { name: "Hired", kind: "HIRED" },
  { name: "Rejected", kind: "REJECTED" },
  { name: "Withdrawn", kind: "WITHDRAWN" },
  { name: "Waiting list", kind: "WAITING" },
];

async function main() {
  for (const [i, name] of SOURCES.entries()) {
    await db.source.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }
  for (const [i, name] of REJECTION_REASONS.entries()) {
    await db.rejectionReason.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }

  const template = await db.pipelineTemplate.upsert({
    where: { name: "Default pipeline" },
    update: {},
    create: { name: "Default pipeline", isDefault: true },
  });
  for (const [i, s] of STAGES.entries()) {
    await db.stage.upsert({
      where: { templateId_name: { templateId: template.id, name: s.name } },
      update: {},
      create: { templateId: template.id, name: s.name, order: i + 1, kind: s.kind },
    });
  }

  // Default roles are only created when missing, so edits made on the Roles screen survive re-seeding.
  for (const r of DEFAULT_ROLES) {
    if (await db.role.findUnique({ where: { key: r.key } })) continue;
    await db.role.create({
      data: {
        id: r.id, key: r.key, name: r.name, description: r.description, isSystem: true,
        permissions: { create: Object.entries(r.permissions).map(([permission, scope]) => ({ permission, scope })) },
      },
    });
  }
  const adminRole = await db.role.findUniqueOrThrow({ where: { key: "ADMIN" } });

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) throw new Error("Set SEED_ADMIN_PASSWORD in .env before seeding.");
  await db.user.upsert({
    where: { email },
    update: {},
    create: {
      name: "Admin",
      email,
      roleId: adminRole.id,
      status: "ACTIVE",
      mustChangePassword: true,
      passwordHash: await argon2.hash(password),
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
