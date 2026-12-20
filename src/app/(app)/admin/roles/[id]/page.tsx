import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { LinkButton } from "@/components/LinkButton";
import { ADMIN_ROLE_KEY, isAction, type PermissionMap } from "@/lib/permissions";
import { RoleEditor } from "./RoleEditor";

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  await requireCan("roles.manage");
  const role = await db.role.findUnique({ where: { id: (await params).id }, include: { permissions: true, _count: { select: { users: true } } } });
  if (!role) notFound();
  const permissions: PermissionMap = {};
  for (const p of role.permissions) if (isAction(p.permission)) permissions[p.permission] = p.scope === "OWN" ? "OWN" : "ALL";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{role.name}</h1>
          <p className="text-sm text-muted-foreground">{role._count.users} user{role._count.users === 1 ? "" : "s"} with this role. Changes apply the next time they load a page.</p>
        </div>
        <LinkButton href="/admin/roles" variant="outline">Back to roles</LinkButton>
      </div>
      <RoleEditor id={role.id} name={role.name} description={role.description ?? ""} permissions={permissions} locked={role.key === ADMIN_ROLE_KEY} />
    </div>
  );
}
