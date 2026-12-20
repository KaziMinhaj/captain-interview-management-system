"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireCan } from "@/lib/session";
import { hashToken, newToken } from "@/lib/tokens";

export type InviteState = { error?: string; link?: string } | undefined;

const INVITE_DAYS = 7;

async function inviteLink(token: string) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/invite/${token}`;
}

export async function inviteUser(_prev: InviteState, form: FormData): Promise<InviteState> {
  const admin = await requireCan("users.manage");
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name."),
      email: z.string().trim().toLowerCase().email("Enter a valid email."),
      roleId: z.string().min(1, "Choose a role."),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (await db.user.findUnique({ where: { email: parsed.data.email } })) {
    return { error: "A user with that email already exists." };
  }
  const role = await db.role.findUnique({ where: { id: parsed.data.roleId } });
  if (!role) return { error: "That role no longer exists." };
  const token = newToken();
  const user = await db.user.create({
    data: {
      ...parsed.data,
      status: "INVITED",
      inviteTokenHash: hashToken(token),
      inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * 864e5),
    },
  });
  await audit({ actorId: admin.id, action: "user.invited", targetType: "User", targetId: user.id, meta: { role: role.name } });
  revalidatePath("/admin/users");
  return { link: await inviteLink(token) };
}

export async function reissueInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  const admin = await requireCan("users.manage");
  const id = String(form.get("userId"));
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.status !== "INVITED") return { error: "Only pending invitations can be re-issued." };
  const token = newToken();
  await db.user.update({
    where: { id },
    data: { inviteTokenHash: hashToken(token), inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * 864e5) },
  });
  await audit({ actorId: admin.id, action: "user.invite_reissued", targetType: "User", targetId: id });
  return { link: await inviteLink(token) };
}

export async function changeRole(form: FormData) {
  const admin = await requireCan("users.manage");
  const id = String(form.get("userId"));
  const roleId = z.string().min(1).parse(form.get("role"));
  if (id === admin.id) throw new Error("You cannot change your own role.");
  const before = await db.user.findUniqueOrThrow({ where: { id }, include: { role: true } });
  if (before.roleId === roleId) return;
  const role = await db.role.findUniqueOrThrow({ where: { id: roleId } });
  await db.user.update({ where: { id }, data: { roleId } });
  await audit({ actorId: admin.id, action: "user.role_changed", targetType: "User", targetId: id, meta: { from: before.role.name, to: role.name } });
  revalidatePath("/admin/users");
}

export async function setUserActive(form: FormData) {
  const admin = await requireCan("users.manage");
  const id = String(form.get("userId"));
  const active = form.get("active") === "true";
  if (id === admin.id) throw new Error("You cannot deactivate yourself.");
  const user = await db.user.findUniqueOrThrow({ where: { id } });
  if (active) {
    await db.user.update({ where: { id }, data: { status: user.passwordHash ? "ACTIVE" : "INVITED" } });
  } else {
    await db.user.update({ where: { id }, data: { status: "DEACTIVATED", inviteTokenHash: null } });
    await db.session.deleteMany({ where: { userId: id } });
  }
  await audit({ actorId: admin.id, action: active ? "user.reactivated" : "user.deactivated", targetType: "User", targetId: id });
  revalidatePath("/admin/users");
}
