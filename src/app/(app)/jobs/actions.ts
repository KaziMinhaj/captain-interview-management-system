"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { defaultTemplate } from "@/lib/candidates";
import { assertCan } from "@/lib/authz";
import { requireCan, requireUser } from "@/lib/session";

const schema = z.object({
  title: z.string().trim().min(1).max(120),
  department: z.string().trim().max(80).optional(),
  location: z.string().trim().max(80).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"]),
  openings: z.coerce.number().int().min(1).max(999),
  status: z.enum(["DRAFT", "OPEN", "ON_HOLD", "CLOSED"]),
  hiringManagerId: z.string().optional(),
});

export async function createJob(form: FormData) {
  const user = await requireCan("job.create");
  const d = schema.parse(Object.fromEntries(form));
  const template = await defaultTemplate();
  const job = await db.job.create({
    data: {
      title: d.title,
      department: d.department || null,
      location: d.location || null,
      employmentType: d.employmentType,
      openings: d.openings,
      status: d.status,
      hiringManagerId: d.hiringManagerId || null,
      pipelineTemplateId: template.id,
    },
  });
  await audit({ actorId: user.id, action: "job.created", targetType: "Job", targetId: job.id, meta: { title: job.title } });
  revalidatePath("/jobs");
}

export async function setJobStatus(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("id"));
  const status = z.enum(["DRAFT", "OPEN", "ON_HOLD", "CLOSED"]).parse(form.get("status"));
  const job = await db.job.findUniqueOrThrow({ where: { id }, select: { hiringManagerId: true } });
  assertCan(user, "job.edit", { ownsJob: job.hiringManagerId === user.id });
  await db.job.update({ where: { id }, data: { status } });
  await audit({ actorId: user.id, action: "job.status_changed", targetType: "Job", targetId: id, meta: { status } });
  revalidatePath("/jobs");
}
