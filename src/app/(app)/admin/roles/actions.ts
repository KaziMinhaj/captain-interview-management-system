"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireCan } from "@/lib/session";
import { ACTIONS, ADMIN_ROLE_KEY, isScoped, type Action } from "@/lib/permissions";

export type RoleState = { error?: string; saved?: boolean } | undefined;

const text = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(60, "Keep the name under 60 characters."),
  description: z.string().trim().max(200, "Keep the description under 200 characters.").optional(),
});

const slug = (name: string) => `${name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "ROLE"}_${randomBytes(2).toString("hex").toUpperCase()}`;

export async function createRole(_prev: RoleState, form: FormData): Promise<RoleState> {
  const admin = await requireCan("roles.manage");
  const parsed = text.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (await db.role.findUnique({ where: { name: parsed.data.name } })) return { error: "A role with that name already exists." };
  const copyFrom = String(form.get("copyFrom") ?? "");
  const source = copyFrom ? await db.role.findUnique({ where: { id: copyFrom }, include: { permissions: true } }) : null;
  const role = await db.role.create({
    data: {
      key: slug(parsed.data.name),
      name: parsed.data.name,
      description: parsed.data.description || null,
      permissions: { create: (source?.permissions ?? []).map((p) => ({ permission: p.permission, scope: p.scope })) },
    },
  });
  await audit({ actorId: admin.id, action: "role.created", targetType: "Role", targetId: role.id, meta: { name: role.name, copiedFrom: source?.name ?? null } });
  revalidatePath("/admin/roles");
  redirect(`/admin/roles/${role.id}`);
}

export async function updateRole(_prev: RoleState, form: FormData): Promise<RoleState> {
  const admin = await requireCan("roles.manage");
  const id = String(form.get("id"));
  const role = await db.role.findUnique({ where: { id }, include: { permissions: true } });
  if (!role) return { error: "That role no longer exists." };
  if (role.key === ADMIN_ROLE_KEY) return { error: "The Admin role always has every permission and cannot be changed." };
  const parsed = text.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const clash = await db.role.findUnique({ where: { name: parsed.data.name } });
  if (clash && clash.id !== id) return { error: "A role with that name already exists." };

  const next: { permission: string; scope: string }[] = [];
  for (const a of ACTIONS) {
    const v = String(form.get(`perm:${a}`) ?? "");
    if (v === "ALL" || v === "on") next.push({ permission: a, scope: "ALL" });
    else if (v === "OWN" && isScoped(a as Action)) next.push({ permission: a, scope: "OWN" });
  }
  // Do not let an admin lock themselves (or everyone) out of role management.
  if (admin.roleKey === role.key && !next.some((p) => p.permission === "roles.manage" && p.scope === "ALL")) {
    return { error: "You cannot remove Manage roles from your own role." };
  }

  await db.$transaction([
    db.role.update({ where: { id }, data: { name: parsed.data.name, description: parsed.data.description || null } }),
    db.rolePermission.deleteMany({ where: { roleId: id } }),
    db.rolePermission.createMany({ data: next.map((p) => ({ ...p, roleId: id })) }),
  ]);
  const before = new Map(role.permissions.map((p) => [p.permission, p.scope]));
  const after = new Map(next.map((p) => [p.permission, p.scope]));
  const changes = ACTIONS.filter((a) => before.get(a) !== after.get(a)).map((a) => `${a}: ${before.get(a) ?? "none"} -> ${after.get(a) ?? "none"}`);
  await audit({ actorId: admin.id, action: "role.updated", targetType: "Role", targetId: id, meta: { name: parsed.data.name, changes } });
  revalidatePath("/admin/roles");
  revalidatePath(`/admin/roles/${id}`);
  return { saved: true };
}

export async function deleteRole(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string } | undefined> {
  const admin = await requireCan("roles.manage");
  const id = String(form.get("id"));
  const role = await db.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
  if (!role) return { error: "That role no longer exists." };
  if (role.key === ADMIN_ROLE_KEY) return { error: "The Admin role cannot be removed." };
  if (role._count.users > 0) {
    return { error: `${role._count.users} user${role._count.users === 1 ? " has" : "s have"} this role. Change their role on the Users page first.` };
  }
  await db.role.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "role.deleted", targetType: "Role", targetId: id, meta: { name: role.name } });
  revalidatePath("/admin/roles");
  return undefined;
}
