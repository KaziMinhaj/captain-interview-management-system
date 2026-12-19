"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/password";
import type { FormState } from "@/app/login/actions";

const schema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "New passwords do not match.", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { message: "Choose a different password.", path: ["password"] });

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  const { user } = session;

  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, parsed.data.current))) {
    await audit({ actorId: user.id, action: "auth.password_change_failed" });
    return { error: "Your current password is not correct." };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.password), mustChangePassword: false },
  });
  // Sign out every other device.
  await db.session.deleteMany({ where: { userId: user.id, NOT: { id: session.id } } });
  await audit({ actorId: user.id, action: "auth.password_changed" });
  redirect("/");
}
