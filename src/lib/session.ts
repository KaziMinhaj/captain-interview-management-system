import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashToken, newToken } from "@/lib/tokens";
import { can, type Action, type Resource } from "@/lib/authz";
import { isAction, type PermissionMap } from "@/lib/permissions";

export const SESSION_COOKIE = "ims_session";
/** Sessions expire after 8 hours of inactivity (NFR-SEC-2). */
export const IDLE_MS = 8 * 60 * 60 * 1000;
/** Only touch the DB to extend the session every 5 minutes. */
const REFRESH_AFTER_MS = 5 * 60 * 1000;

export async function createSession(userId: string) {
  const token = newToken();
  await db.session.create({
    data: {
      userId,
      sessionToken: hashToken(token),
      expires: new Date(Date.now() + IDLE_MS),
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: IDLE_MS / 1000,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { sessionToken: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Current session and user, or null. Cached per request. Extends the idle timeout. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { sessionToken: hashToken(token) },
    include: { user: { include: { role: { include: { permissions: true } } } } },
  });
  if (!session || session.expires < new Date() || session.user.status !== "ACTIVE") return null;
  if (session.expires.getTime() - Date.now() < IDLE_MS - REFRESH_AFTER_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { expires: new Date(Date.now() + IDLE_MS) },
    });
  }
  const { role, ...user } = session.user;
  const permissions: PermissionMap = {};
  for (const p of role.permissions) if (isAction(p.permission)) permissions[p.permission] = p.scope === "OWN" ? "OWN" : "ALL";
  return { ...session, user: { ...user, roleKey: role.key, roleName: role.name, permissions } };
});

/** Signed-in user. Redirects to login, or to change-password when it is forced. */
export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/account/password");
  return session.user;
}

/** requireUser plus a server-side permission check (NFR-SEC-3). */
export async function requireCan(action: Action, resource: Resource = {}) {
  const user = await requireUser();
  // 404 rather than 403 so restricted pages do not reveal they exist.
  if (!can(user, action, resource)) notFound();
  return user;
}
