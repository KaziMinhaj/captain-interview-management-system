"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireCan } from "@/lib/session";

const nameSchema = z.string().trim().min(1).max(80);
const kindSchema = z.enum(["source", "reason", "tag"]);

export async function addItem(form: FormData) {
  const admin = await requireCan("templates.configure");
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
  const admin = await requireCan("templates.configure");
  const kind = z.enum(["source", "reason"]).parse(form.get("kind"));
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  if (kind === "source") await db.source.update({ where: { id }, data: { active } });
  else await db.rejectionReason.update({ where: { id }, data: { active } });
  await audit({ actorId: admin.id, action: `list.${kind}_${active ? "enabled" : "disabled"}`, targetId: id });
  revalidatePath("/admin/lists");
}

export async function deleteTag(form: FormData) {
  const admin = await requireCan("templates.configure");
  const id = String(form.get("id"));
  const tag = await db.tag.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "list.tag_deleted", targetId: id, meta: { name: tag.name } });
  revalidatePath("/admin/lists");
}
