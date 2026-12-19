"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { normalizeEmail, normalizePhone } from "@/lib/normalize";
import { createApplication, moveApplication, UserError } from "@/lib/candidates";
import { parseUploadedItems, verifyUploads } from "@/lib/documents";
import type { ActionState } from "@/components/ActionForm";

async function run(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const ok = await fn();
    return ok ? { ok } : undefined;
  } catch (e) {
    if (e instanceof UserError || e instanceof z.ZodError) {
      return { error: e instanceof z.ZodError ? e.issues[0].message : e.message };
    }
    throw e;
  }
}

/** Signed-in user who may open this candidate; throws otherwise. */
async function viewer(candidateId: string) {
  const user = await requireUser();
  if (!(await canViewCandidate(user, candidateId))) throw new UserError("Not allowed.");
  return user;
}

async function writer(candidateId: string) {
  const user = await viewer(candidateId);
  if (!can(user, "candidate.write")) throw new UserError("Not allowed.");
  return user;
}

const num = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(min).max(max).optional());

const detailsSchema = z.object({
  candidateId: z.string(),
  name: z.string().trim().min(1, "Enter a name.").max(120),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(160).optional(),
  currentEmployer: z.string().trim().max(120).optional(),
  education: z.string().trim().max(300).optional(),
  noticePeriod: z.string().trim().max(80).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
  portfolioUrl: z.string().trim().max(300).optional(),
  paperLocation: z.string().trim().max(120).optional(),
  sourceId: z.string().optional(),
  yearsExperience: num(0, 70),
  expectedSalary: num(0, 1e9),
});

export async function updateDetails(_p: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const d = detailsSchema.parse(Object.fromEntries(form));
    const user = await writer(d.candidateId);
    const email = d.email || null;
    const phone = d.phone || null;
    if (!email && !phone) throw new UserError("Keep a phone number or an email.");
    if (email && !normalizeEmail(email)) throw new UserError("That email address does not look right.");
    if (phone && !normalizePhone(phone)) throw new UserError("That phone number looks too short.");
    const doNotRehire = form.get("doNotRehire") === "on";
    await db.candidate.update({
      where: { id: d.candidateId },
      data: {
        name: d.name,
        email,
        emailNormalized: normalizeEmail(email),
        phone,
        phoneNormalized: normalizePhone(phone),
        currentEmployer: d.currentEmployer || null,
        education: d.education || null,
        noticePeriod: d.noticePeriod || null,
        linkedinUrl: d.linkedinUrl || null,
        portfolioUrl: d.portfolioUrl || null,
        paperLocation: d.paperLocation || null,
        sourceId: d.sourceId || null,
        yearsExperience: d.yearsExperience ?? null,
        expectedSalary: d.expectedSalary ?? null,
        doNotRehire,
      },
    });
    await audit({ actorId: user.id, action: "candidate.updated", targetType: "Candidate", targetId: d.candidateId, meta: { doNotRehire } });
    revalidatePath(`/candidates/${d.candidateId}`);
    return "Details saved.";
  });
}

export async function changeStatus(_p: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const d = z
      .object({
        candidateId: z.string(),
        applicationId: z.string(),
        toStageId: z.string().min(1, "Choose a status."),
        comment: z.string().trim().max(2000).optional(),
        reasonId: z.string().optional(),
        followUpDate: z.string().optional(),
      })
      .parse(Object.fromEntries(form));
    const user = await viewer(d.candidateId);
    const app = await db.application.findFirstOrThrow({ where: { id: d.applicationId, candidateId: d.candidateId }, include: { job: true } });
    if (!can(user, "application.move", { ownsJob: app.job.hiringManagerId === user.id })) throw new UserError("Not allowed.");
    const to = await moveApplication({
      applicationId: d.applicationId,
      toStageId: d.toStageId,
      userId: user.id,
      comment: d.comment,
      reasonId: d.reasonId,
      followUpDate: d.followUpDate || null,
    });
    revalidatePath(`/candidates/${d.candidateId}`);
    revalidatePath("/");
    return `Moved to ${to.name}.`;
  });
}

export async function reactivate(_p: ActionState, form: FormData): Promise<ActionState> {
  let newId = "";
  const res = await run(async () => {
    const d = z
      .object({ candidateId: z.string(), applicationId: z.string(), jobId: z.string().min(1, "Choose a position."), comment: z.string().trim().max(2000).optional() })
      .parse(Object.fromEntries(form));
    const user = await writer(d.candidateId);
    const old = await db.application.findFirstOrThrow({
      where: { id: d.applicationId, candidateId: d.candidateId },
      include: { stage: true, reactivations: { select: { id: true } } },
    });
    if (old.stage.kind !== "WAITING") throw new UserError("Only waiting-list applications can be reactivated.");
    if (old.reactivations.length > 0) throw new UserError("This application was already reactivated.");
    const job = await db.job.findUniqueOrThrow({ where: { id: d.jobId } });
    if (job.status !== "OPEN") throw new UserError("That position is not open for applications.");
    const app = await db.$transaction((tx) =>
      createApplication(tx, {
        candidateId: d.candidateId,
        jobId: d.jobId,
        sourceId: old.sourceId,
        applyDate: new Date(new Date().toISOString().slice(0, 10)),
        stageName: "Applied",
        userId: user.id,
        comment: d.comment || "Reactivated from the waiting list",
        reactivatedFromId: old.id,
      }),
    );
    newId = app.id;
    await audit({ actorId: user.id, action: "application.reactivated", targetType: "Application", targetId: app.id, meta: { from: old.id } });
    revalidatePath(`/candidates/${d.candidateId}`);
    revalidatePath("/waiting");
    revalidatePath("/");
    return "Reactivated as a new application dated today.";
  });
  return res ?? (newId ? { ok: "Reactivated." } : undefined);
}

export async function addRemark(_p: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const d = z
      .object({ candidateId: z.string(), type: z.enum(["NOTE", "CALL", "INTERVIEW"]), body: z.string().trim().min(1, "Write the remark.").max(5000) })
      .parse(Object.fromEntries(form));
    const user = await viewer(d.candidateId);
    const r = await db.remark.create({ data: { candidateId: d.candidateId, type: d.type, body: d.body, authorId: user.id } });
    // A call remark counts as contact for the waiting-list "last contacted" column (FR-WAI-2).
    if (d.type === "CALL") await db.application.updateMany({ where: { candidateId: d.candidateId, stage: { kind: "WAITING" } }, data: { lastContactedAt: new Date() } });
    await audit({ actorId: user.id, action: "remark.added", targetType: "Remark", targetId: r.id });
    revalidatePath(`/candidates/${d.candidateId}`);
    return "Remark added.";
  });
}

export async function setRemarkHidden(form: FormData) {
  const user = await requireUser();
  if (!can(user, "remark.hide")) return;
  const id = String(form.get("id"));
  const hidden = form.get("hidden") === "true";
  const r = await db.remark.update({
    where: { id },
    data: { hidden, hiddenById: hidden ? user.id : null, hiddenAt: hidden ? new Date() : null },
  });
  await audit({ actorId: user.id, action: hidden ? "remark.hidden" : "remark.unhidden", targetType: "Remark", targetId: id });
  revalidatePath(`/candidates/${r.candidateId}`);
}

export async function addDocuments(_p: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const candidateId = String(form.get("candidateId"));
    const user = await writer(candidateId);
    if (form.get("uploading")) throw new UserError("Wait for the file upload to finish.");
    const docs = await verifyUploads(parseUploadedItems(form.get("files")));
    if (docs.length === 0) throw new UserError("Choose at least one file.");
    const applicationId = String(form.get("applicationId") || "") || null;
    await db.document.createMany({ data: docs.map((x) => ({ ...x, candidateId, applicationId, addedById: user.id })) });
    await audit({ actorId: user.id, action: "document.added", targetType: "Candidate", targetId: candidateId, meta: { count: docs.length } });
    revalidatePath(`/candidates/${candidateId}`);
    return `${docs.length} file(s) added. Older versions are kept.`;
  });
}

export async function addTag(_p: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const d = z.object({ candidateId: z.string(), name: z.string().trim().min(1, "Enter a tag.").max(40) }).parse(Object.fromEntries(form));
    const user = await writer(d.candidateId);
    const tag = await db.tag.upsert({ where: { name: d.name }, update: {}, create: { name: d.name } });
    await db.candidateTag.upsert({
      where: { candidateId_tagId: { candidateId: d.candidateId, tagId: tag.id } },
      update: {},
      create: { candidateId: d.candidateId, tagId: tag.id },
    });
    await audit({ actorId: user.id, action: "candidate.tag_added", targetType: "Candidate", targetId: d.candidateId, meta: { tag: d.name } });
    revalidatePath(`/candidates/${d.candidateId}`);
  });
}

export async function removeTag(form: FormData) {
  const candidateId = String(form.get("candidateId"));
  const user = await writer(candidateId);
  await db.candidateTag.deleteMany({ where: { candidateId, tagId: String(form.get("tagId")) } });
  await audit({ actorId: user.id, action: "candidate.tag_removed", targetType: "Candidate", targetId: candidateId });
  revalidatePath(`/candidates/${candidateId}`);
}
