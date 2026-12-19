import { db } from "@/lib/db";
import { requireCan, requireUser } from "@/lib/session";
import { btn2Cls, cardCls } from "@/components/ui";
import { changeRole, setUserActive } from "./actions";
import { ROLES } from "@/lib/roles";
import { InviteForm, ReissueForm } from "./InviteForms";

export default async function UsersPage() {
  await requireCan("users.manage");
  const me = await requireUser();
  const users = await db.user.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }] });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Users</h1>
      <section className={cardCls} aria-labelledby="invite-h">
        <h2 id="invite-h" className="mb-3 font-medium text-slate-900">Invite a user</h2>
        <InviteForm />
      </section>
      <section className={`${cardCls} overflow-x-auto`} aria-label="All users">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr><th className="pb-2">Name</th><th>Email</th><th>Status</th><th>2FA</th><th>Role</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === me.id;
              return (
                <tr key={u.id} className="border-t border-slate-100 align-top">
                  <td className="py-2 pr-2">{u.name}</td>
                  <td className="pr-2">{u.email}</td>
                  <td className="pr-2 capitalize">{u.status.toLowerCase()}</td>
                  <td className="pr-2">{u.totpEnabled ? "On" : "Off"}</td>
                  <td className="pr-2">
                    <form action={changeRole} className="flex gap-2">
                      <input type="hidden" name="userId" value={u.id} />
                      <select name="role" defaultValue={u.role} disabled={self} aria-label={`Role for ${u.name}`}
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm">
                        {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                      {!self && <button className={btn2Cls}>Save</button>}
                    </form>
                  </td>
                  <td className="space-y-2 py-2">
                    {!self && (
                      <form action={setUserActive}>
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="active" value={u.status === "DEACTIVATED" ? "true" : "false"} />
                        <button className={btn2Cls}>{u.status === "DEACTIVATED" ? "Reactivate" : "Deactivate"}</button>
                      </form>
                    )}
                    {u.status === "INVITED" && <ReissueForm userId={u.id} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
