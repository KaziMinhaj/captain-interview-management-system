"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { createSession, destroySession, getSession } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";
import { verifyTotp } from "@/lib/totp";

export type FormState = { error?: string } | undefined;

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const GENERIC = "Incorrect email or password.";
// Verified when the user does not exist so response time doesn't reveal accounts.
const DUMMY_HASH = hashPassword("dummy-password-for-timing");

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: GENERIC };
  const { email, password } = parsed.data;

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash || user.status !== "ACTIVE") {
    await verifyPassword(await DUMMY_HASH, password);
    await audit({ action: "auth.login_failed", meta: { email } });
    return { error: GENERIC };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  if (!(await verifyPassword(user.passwordHash, password))) {
    const failures = user.failedLogins + 1;
    const lock = failures >= MAX_FAILURES;
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins: lock ? 0 : failures, lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null },
    });
    await audit({ actorId: user.id, action: lock ? "auth.locked" : "auth.login_failed" });
    return { error: GENERIC };
  }

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id, user.totpEnabled);
  if (!user.totpEnabled) await audit({ actorId: user.id, action: "auth.login" });
  redirect(user.totpEnabled ? "/login/2fa" : "/");
}

const codeSchema = z.object({ code: z.string().regex(/^\s*\d{3}\s?\d{3}\s*$/) });

export async function verifyLogin2fa(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session || !session.mfaPending) redirect("/login");
  const { user } = session;

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }
  const parsed = codeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success || !user.totpSecret || !verifyTotp(user.totpSecret, user.email, parsed.data.code)) {
    const failures = user.failedLogins + 1;
    const lock = failures >= MAX_FAILURES;
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins: lock ? 0 : failures, lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null },
    });
    if (lock) {
      await db.session.delete({ where: { id: session.id } });
      await audit({ actorId: user.id, action: "auth.locked" });
      redirect("/login");
    }
    await audit({ actorId: user.id, action: "auth.2fa_failed" });
    return { error: "That code is not valid." };
  }

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0 } });
  await db.session.update({ where: { id: session.id }, data: { mfaPending: false } });
  await audit({ actorId: user.id, action: "auth.login", meta: { mfa: true } });
  redirect("/");
}

export async function logout() {
  const session = await getSession();
  await destroySession();
  if (session) await audit({ actorId: session.userId, action: "auth.logout" });
  redirect("/login");
}
