"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hashToken } from "@/lib/tokens";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { createSession } from "@/lib/session";
import type { FormState } from "@/app/login/actions";

const schema = z
  .object({
    token: z.string().min(10),
    name: z.string().trim().min(1, "Enter your name."),
    password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export async function acceptInvite(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { token, name, password } = parsed.data;

  const user = await db.user.findFirst({
    where: { inviteTokenHash: hashToken(token), status: "INVITED", inviteExpiresAt: { gt: new Date() } },
  });
  if (!user) return { error: "This invitation is invalid or has expired. Ask an admin for a new one." };

  await db.user.update({
    where: { id: user.id },
    data: { name, passwordHash: await hashPassword(password), status: "ACTIVE", inviteTokenHash: null, inviteExpiresAt: null },
  });
  await audit({ actorId: user.id, action: "user.invite_accepted", targetType: "User", targetId: user.id });
  await createSession(user.id, false);
  redirect(user.role === "ADMIN" ? "/account/2fa" : "/");
}
