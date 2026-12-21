"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { defaultTemplate } from "@/lib/candidates";
import { requireCan } from "@/lib/session";
import { checkDelete, checkKindChange, checkMove, KINDS, type StatusKind, type StatusRow } from "@/lib/statuses";

export type StatusState = { error?: string; ok?: boolean } | undefined;

const fields = z.object({
  name: z.string().trim().min(1, "Enter a status name.").max(40, "Keep the name under 40 characters."),
  kind: z.enum(KINDS as [StatusKind, ...StatusKind[]]),
});

async function load() {
  const t = await defaultTemplate();
  const stages = await db.stage.findMany({
    where: { templateId: t.id },
    orderBy: { order: "asc" },
    include: { _count: { select: { applications: true, fromChanges: true, toChanges: true } } },
  });
  const rows: StatusRow[] = stages.map((s) => ({
    id: s.id, name: s.name, kind: s.kind as StatusKind, order: s.order,
    used: s._count.applications + s._count.fromChanges + s._count.toChanges,
  }));
  return { templateId: t.id, rows };
}

export async function saveStatus(_prev: StatusState, form: FormData): Promise<StatusState> {
  const admin = await requireCan("lists.manage");
  const parsed = fields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { templateId, rows } = await load();
  const id = String(form.get("id") ?? "");
  const clash = rows.find((r) => r.name.toLowerCase() === parsed.data.name.toLowerCase() && r.id !== id);
  if (clash) return { error: "A status with that name already exists." };

  if (!id) {
    const created = await db.stage.create({
      data: { templateId, name: parsed.data.name, kind: parsed.data.kind, order: Math.max(0, ...rows.map((r) => r.order)) + 1 },
    });
    await audit({ actorId: admin.id, action: "status.created", targetType: "Stage", targetId: created.id, meta: parsed.data });
  } else {
    const target = rows.find((r) => r.id === id);
    if (!target) return { error: "That status no longer exists." };
    const err = checkKindChange(rows, target, parsed.data.kind);
    if (err) return { error: err };
    await db.stage.update({ where: { id }, data: parsed.data });
    await audit({ actorId: admin.id, action: "status.updated", targetType: "Stage", targetId: id, meta: { from: { name: target.name, kind: target.kind }, to: parsed.data } });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeStatus(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string } | undefined> {
  const admin = await requireCan("lists.manage");
  const id = String(form.get("id"));
  const { rows } = await load();
  const target = rows.find((r) => r.id === id);
  if (!target) return { error: "That status no longer exists." };
  const err = checkDelete(rows, target);
  if (err) return { error: err };
  await db.stage.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "status.deleted", targetType: "Stage", targetId: id, meta: { name: target.name } });
  revalidatePath("/", "layout");
  return undefined;
}

export async function moveStatus(form: FormData) {
  const admin = await requireCan("lists.manage");
  const id = String(form.get("id"));
  const dir = form.get("dir") === "up" ? "up" : "down";
  const { rows } = await load();
  const target = rows.find((r) => r.id === id);
  if (!target) return;
  const r = checkMove(rows, target, dir);
  if ("error" in r) return;
  // (templateId, order) is unique, so swap through a temporary value.
  await db.$transaction([
    db.stage.update({ where: { id: target.id }, data: { order: -1 } }),
    db.stage.update({ where: { id: r.other.id }, data: { order: target.order } }),
    db.stage.update({ where: { id: target.id }, data: { order: r.other.order } }),
  ]);
  await audit({ actorId: admin.id, action: "status.reordered", targetType: "Stage", targetId: id, meta: { name: target.name, dir } });
  revalidatePath("/", "layout");
}
