"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { assertCan } from "@/lib/authz";
import { requireCan } from "@/lib/session";
import { normalizeEmail, normalizePhone } from "@/lib/normalize";
import { createApplication, defaultTemplate, findDuplicates, UserError, type DuplicateMatch } from "@/lib/candidates";
import { assertSingleCv, parseUploadedItems, verifyUploads } from "@/lib/documents";

export type IntakeState =
  | { error?: string; duplicates?: DuplicateMatch[]; values?: Record<string, string>; saved?: string }
  | undefined;

const schema = z.object({
  name: z.string().trim().min(1, "Enter the candidate's name.").max(120),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(160).optional(),
  jobId: z.string().optional(),
  newJobTitle: z.string().trim().max(120).optional(),
  sourceId: z.string().optional(),
  applyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid apply date."),
  stageName: z.string().min(1),
  comment: z.string().trim().max(2000).optional(),
  reasonId: z.string().optional(),
  paperLocation: z.string().trim().max(120).optional(),
  resolution: z.string().optional(),
  intent: z.string().optional(),
  uploading: z.string().optional(),
});

export async function createCandidate(_prev: IntakeState, form: FormData): Promise<IntakeState> {
  const user = await requireCan("candidate.create");
  const raw = Object.fromEntries(form) as Record<string, string>;
  const { files: _files, ...values } = raw;
  void _files;
  const fail = (error: string): IntakeState => ({ error, values });

  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;

  if (d.uploading) return fail("Wait for the file upload to finish.");
  const email = d.email || null;
  const phone = d.phone || null;
  if (!email && !phone) return fail("Enter a phone number or an email.");
  const emailNormalized = normalizeEmail(email);
  const phoneNormalized = normalizePhone(phone);
  if (email && !emailNormalized) return fail("That email address does not look right.");
  if (phone && !phoneNormalized) return fail("That phone number looks too short.");
  if (!d.jobId && !d.newJobTitle) return fail("Choose the position applied for.");

  let docs;
  try {
    docs = await verifyUploads(parseUploadedItems(form.get("files")));
  } catch (e) {
    return fail((e as Error).message);
  }
  try {
    assertSingleCv(docs, 0);
  } catch (e) {
    return fail((e as Error).message);
  }

  // FR-CVI-4: one person keeps one profile. Ask before creating a second one.
  if (!d.resolution) {
    const duplicates = await findDuplicates(emailNormalized, phoneNormalized);
    if (duplicates.length > 0) return { duplicates, values };
  }
  const attachId = d.resolution?.startsWith("attach:") ? d.resolution.slice(7) : null;

  let candidateId: string;
  try {
    candidateId = await db.$transaction(async (tx) => {
      let jobId = d.jobId;
      if (!jobId) {
        assertCan(user, "job.create");
        const template = await defaultTemplate();
        const job = await tx.job.create({ data: { title: d.newJobTitle!, status: "OPEN", pipelineTemplateId: template.id } });
        jobId = job.id;
        await audit({ actorId: user.id, action: "job.created", targetType: "Job", targetId: job.id, meta: { title: job.title, via: "intake" } });
      } else {
        const job = await tx.job.findUnique({ where: { id: jobId } });
        if (!job) throw new UserError("That position no longer exists.");
        if (job.status !== "OPEN") throw new UserError("That position is not open for applications.");
      }

      let id: string;
      if (attachId) {
        const existing = await tx.candidate.findUnique({ where: { id: attachId } });
        if (!existing) throw new UserError("The existing profile was not found.");
        id = existing.id;
        assertSingleCv(docs, await tx.document.count({ where: { candidateId: id, type: "CV" } }));
        await tx.candidate.update({
          where: { id },
          data: {
            ...(existing.email ? {} : { email, emailNormalized }),
            ...(existing.phone ? {} : { phone, phoneNormalized }),
            ...(existing.paperLocation || !d.paperLocation ? {} : { paperLocation: d.paperLocation }),
          },
        });
      } else {
        const c = await tx.candidate.create({
          data: {
            name: d.name,
            email,
            emailNormalized,
            phone,
            phoneNormalized,
            sourceId: d.sourceId || null,
            paperLocation: d.paperLocation || null,
            createdById: user.id,
          },
        });
        id = c.id;
      }

      const app = await createApplication(tx, {
        candidateId: id,
        jobId,
        sourceId: d.sourceId || null,
        applyDate: new Date(d.applyDate),
        stageName: d.stageName,
        userId: user.id,
        comment: d.comment,
        reasonId: d.reasonId,
      });
      if (docs.length) {
        await tx.document.createMany({
          data: docs.map((x) => ({ ...x, candidateId: id, applicationId: app.id, addedById: user.id })),
        });
      }
      return id;
    });
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    throw e;
  }

  await audit({
    actorId: user.id,
    action: attachId ? "candidate.cv_added" : "candidate.created",
    targetType: "Candidate",
    targetId: candidateId,
    meta: { documents: docs.length },
  });
  revalidatePath("/");
  if (d.intent === "another") return { saved: d.name };
  redirect(`/candidates/${candidateId}`);
}
