import { db } from "@/lib/db";
import { requireCan, requireUser } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SelectField } from "@/components/fields";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { changeRole, setUserActive } from "./actions";
import { InviteDialog, ReissueForm } from "./InviteForms";

export default async function UsersPage() {
  await requireCan("users.manage");
  const me = await requireUser();
  const [users, roles] = await Promise.all([
    db.user.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }] }),
    db.role.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }] }),
  ]);
  const roleOptions = roles.map((r) => ({ value: r.id, label: r.name }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Users</h1>
        <InviteDialog roleOptions={roleOptions} />
      </div>
      <Card aria-label="All users">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead>Role</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const self = u.id === me.id;
                return (
                  <TableRow key={u.id} className="align-top">
                    <TableCell>{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <Badge variant={u.status === "ACTIVE" ? "secondary" : "outline"} className="capitalize">{u.status.toLowerCase()}</Badge>
                    </TableCell>
                    <TableCell>
                      <form action={changeRole} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={u.id} />
                        <SelectField name="role" options={roleOptions} defaultValue={u.roleId} disabled={self} aria-label={`Role for ${u.name}`} className="w-40" />
                        {!self && <Button type="submit" variant="outline" size="sm">Save</Button>}
                      </form>
                    </TableCell>
                    <TableCell className="space-y-2">
                      {!self && (
                        <form action={setUserActive}>
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="active" value={u.status === "DEACTIVATED" ? "true" : "false"} />
                          <Button type="submit" variant={u.status === "DEACTIVATED" ? "outline" : "destructive"} size="sm">
                            {u.status === "DEACTIVATED" ? "Reactivate" : "Deactivate"}
                          </Button>
                        </form>
                      )}
                      {u.status === "INVITED" && <ReissueForm userId={u.id} />}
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
