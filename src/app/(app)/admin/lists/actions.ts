"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireCan } from "@/lib/session";

const nameSchema = z.string().trim().min(1).max(80);
const kindSchema = z.enum(["source", "reason", "tag"]);

export async function addItem(form: FormData) {
  const admin = await requireCan("lists.manage");
  const kind = kindSchema.parse(form.get("kind"));
  const name = nameSchema.parse(form.get("name"));
  const data = { name };
  const row =
    kind === "source" ? await db.source.upsert({ where: { name }, update: { active: true }, create: data })
    : kind === "reason" ? await db.rejectionReason.upsert({ where: { name }, update: { active: true }, create: data })
    : await db.tag.upsert({ where: { name }, update: {}, create: data });
  await audit({ actorId: admin.id, action: `list.${kind}_added`, targetId: row.id, meta: { name } });
  revalidatePath("/admin/lists");
}

export async function toggleItem(form: FormData) {
  const admin = await requireCan("lists.manage");
  const kind = z.enum(["source", "reason"]).parse(form.get("kind"));
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  if (kind === "source") await db.source.update({ where: { id }, data: { active } });
  else await db.rejectionReason.update({ where: { id }, data: { active } });
  await audit({ actorId: admin.id, action: `list.${kind}_${active ? "enabled" : "disabled"}`, targetId: id });
  revalidatePath("/admin/lists");
}

export async function removeItem(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string } | undefined> {
  const admin = await requireCan("lists.manage");
  const kind = z.enum(["source", "reason"]).parse(form.get("kind"));
  const id = String(form.get("id"));
  // Never delete something that history points at: it would silently blank the source/reason on old records.
  if (kind === "source") {
    const [c, a] = await Promise.all([db.candidate.count({ where: { sourceId: id } }), db.application.count({ where: { sourceId: id } })]);
    if (c + a > 0) return { error: "This source is used by existing candidates. Disable it instead so history is kept." };
    const row = await db.source.delete({ where: { id } });
    await audit({ actorId: admin.id, action: "list.source_deleted", targetId: id, meta: { name: row.name } });
  } else {
    const n = await db.stageChange.count({ where: { reasonId: id } });
    if (n > 0) return { error: "This reason is used on existing records. Disable it instead so history is kept." };
    const row = await db.rejectionReason.delete({ where: { id } });
    await audit({ actorId: admin.id, action: "list.reason_deleted", targetId: id, meta: { name: row.name } });
  }
  revalidatePath("/admin/lists");
  return undefined;
}

export async function deleteTag(form: FormData) {
  const admin = await requireCan("lists.manage");
  const id = String(form.get("id"));
  const tag = await db.tag.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "list.tag_deleted", targetId: id, meta: { name: tag.name } });
  revalidatePath("/admin/lists");
}
