"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import { newTotpSecret, verifyTotp } from "@/lib/totp";
import type { FormState } from "@/app/login/actions";

async function currentUser() {
  const session = await getSession();
  if (!session || session.mfaPending) redirect("/login");
  return session.user;
}

export async function startTotp() {
  const user = await currentUser();
  if (user.totpEnabled) redirect("/");
  await db.user.update({ where: { id: user.id }, data: { totpSecret: newTotpSecret() } });
  redirect("/account/2fa");
}

export async function enableTotp(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  const code = String(form.get("code") ?? "");
  if (!user.totpSecret || !verifyTotp(user.totpSecret, user.email, code)) {
    return { error: "That code is not valid. Check your authenticator app and try again." };
  }
  await db.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
  await audit({ actorId: user.id, action: "auth.2fa_enabled" });
  redirect("/");
}
