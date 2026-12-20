import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { LinkButton } from "@/components/LinkButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_ROLE_KEY } from "@/lib/permissions";
import { AddRoleDialog } from "./AddRoleDialog";
import { deleteRole } from "./actions";

export default async function RolesPage() {
  await requireCan("roles.manage");
  const roles = await db.role.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: { _count: { select: { users: true, permissions: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Roles</h1>
          <p className="text-sm text-muted-foreground">Choose what each role can see and do. Assign roles on the Users page.</p>
        </div>
        <AddRoleDialog roles={roles.map((r) => ({ value: r.id, label: r.name }))} />
      </div>
      <Card aria-label="All roles">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Users</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((r) => {
                const locked = r.key === ADMIN_ROLE_KEY;
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-medium">{r.name} {locked && <Badge variant="secondary" className="ml-1">Locked</Badge>}</div>
                      {r.description && <div className="text-sm text-muted-foreground">{r.description}</div>}
                    </TableCell>
                    <TableCell>{r._count.users}</TableCell>
                    <TableCell>{r._count.permissions}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <LinkButton href={`/admin/roles/${r.id}`} variant="outline" size="sm">{locked ? "View" : "Edit"}</LinkButton>
                        {!locked && (
                          <ConfirmDelete
                            title={`Remove the ${r.name} role?`}
                            description="This cannot be undone. A role that still has users cannot be removed."
                            action={deleteRole}
                            fields={{ id: r.id }}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
