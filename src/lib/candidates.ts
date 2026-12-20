import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { validateStatusChange } from "@/lib/applications";

/** Error whose message is safe to show to the user. */
export class UserError extends Error {}

export type DuplicateMatch = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  applications: number;
  lastApplyDate: Date | null;
};

/** Candidates sharing a normalised email or phone with the given values (FR-CVI-4). */
export async function findDuplicates(
  emailNormalized: string | null,
  phoneNormalized: string | null,
  excludeId?: string,
): Promise<DuplicateMatch[]> {
  const or: Prisma.CandidateWhereInput[] = [];
  if (emailNormalized) or.push({ emailNormalized });
  if (phoneNormalized) or.push({ phoneNormalized });
  if (or.length === 0) return [];
  const rows = await db.candidate.findMany({
    where: { OR: or, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    include: { applications: { select: { applyDate: true }, orderBy: { applyDate: "desc" } } },
    take: 5,
  });
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    applications: c.applications.length,
    lastApplyDate: c.applications[0]?.applyDate ?? null,
  }));
}

export async function defaultTemplate() {
  const t = await db.pipelineTemplate.findFirst({ where: { isDefault: true }, include: { stages: { orderBy: { order: "asc" } } } });
  if (!t) throw new Error("No default pipeline template. Run the seed.");
  return t;
}

type StatusFields = { comment?: string | null; reasonId?: string | null; followUpDate?: string | null };

function statusData(kind: string, f: StatusFields) {
  const reject = kind === "REJECTED" || kind === "WITHDRAWN";
  return {
    rejectionReasonId: reject ? (f.reasonId ?? null) : null,
    waitingSince: kind === "WAITING" ? new Date() : null,
    followUpDate: kind === "WAITING" && f.followUpDate ? new Date(f.followUpDate) : null,
  };
}

/** Creates an application with the status named `stageName`, or the first status when omitted. */
export async function createApplication(
  tx: Prisma.TransactionClient,
  p: StatusFields & {
    candidateId: string;
    jobId: string;
    sourceId?: string | null;
    applyDate: Date;
    stageName?: string;
    userId: string;
    reactivatedFromId?: string | null;
  },
) {
  const job = await tx.job.findUniqueOrThrow({ where: { id: p.jobId } });
  const stage = await tx.stage.findFirst({
    where: { templateId: job.pipelineTemplateId, ...(p.stageName ? { name: p.stageName } : {}) },
    orderBy: { order: "asc" },
  });
  if (!stage) throw new UserError("That status does not exist for the chosen position.");
  const check = validateStatusChange({ kind: stage.kind, ...p });
  if (!check.ok) throw new UserError(check.error);

  const app = await tx.application.create({
    data: {
      candidateId: p.candidateId,
      jobId: p.jobId,
      stageId: stage.id,
      sourceId: p.sourceId ?? null,
      applyDate: p.applyDate,
      reactivatedFromId: p.reactivatedFromId ?? null,
      ...statusData(stage.kind, p),
    },
  });
  await tx.stageChange.create({
    data: {
      applicationId: app.id,
      fromStageId: null,
      toStageId: stage.id,
      userId: p.userId,
      comment: p.comment?.trim() || null,
      reasonId: p.reasonId || null,
    },
  });
  return app;
}

/** Moves an application to another stage, recording who/when/why (FR-PIP-2, FR-PIP-3). */
export async function moveApplication(
  p: StatusFields & { applicationId: string; toStageId: string; userId: string },
) {
  const result = await db.$transaction(async (tx) => {
    const app = await tx.application.findUniqueOrThrow({ where: { id: p.applicationId }, include: { job: true } });
    const to = await tx.stage.findUniqueOrThrow({ where: { id: p.toStageId } });
    if (to.templateId !== app.job.pipelineTemplateId) throw new UserError("That status does not belong to this pipeline.");
    if (to.id === app.stageId) throw new UserError("The application is already in that status.");
    const check = validateStatusChange({ kind: to.kind, ...p });
    if (!check.ok) throw new UserError(check.error);

    await tx.application.update({ where: { id: app.id }, data: { stageId: to.id, ...statusData(to.kind, p) } });
    await tx.stageChange.create({
      data: {
        applicationId: app.id,
        fromStageId: app.stageId,
        toStageId: to.id,
        userId: p.userId,
        comment: p.comment?.trim() || null,
        reasonId: to.kind === "REJECTED" || to.kind === "WITHDRAWN" ? p.reasonId || null : null,
      },
    });
    return { app, to };
  });
  await audit({
    actorId: p.userId,
    action: "application.stage_changed",
    targetType: "Application",
    targetId: p.applicationId,
    meta: { from: result.app.stageId, to: result.to.id, stage: result.to.name },
  });
  return result.to;
}
