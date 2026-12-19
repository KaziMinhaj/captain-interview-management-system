"use client";

import { useActionState } from "react";
import { FormError } from "@/components/AuthCard";
import { btn2Cls, btnCls, inputCls, labelCls } from "@/components/ui";
import { ROLES } from "@/lib/roles";
import { inviteUser, reissueInvite } from "./actions";

function LinkBox({ link }: { link: string }) {
  return (
    <div role="status" className="mt-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">
      <p className="mb-1 font-medium">Invitation link (valid 7 days). Email sending is not set up yet, so send it to them yourself:</p>
      <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={inputCls} aria-label="Invitation link" />
    </div>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteUser, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <div className="sm:col-span-4"><FormError message={state?.error} /></div>
      <div>
        <label htmlFor="inv-name" className={labelCls}>Name</label>
        <input id="inv-name" name="name" required className={inputCls} />
      </div>
      <div>
        <label htmlFor="inv-email" className={labelCls}>Email</label>
        <input id="inv-email" name="email" type="email" required className={inputCls} />
      </div>
      <div>
        <label htmlFor="inv-role" className={labelCls}>Role</label>
        <select id="inv-role" name="role" defaultValue="RECRUITER" className={inputCls}>
          {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <button type="submit" disabled={pending} className={btnCls}>Create invitation</button>
      <div className="sm:col-span-4">{state?.link && <LinkBox link={state.link} />}</div>
    </form>
  );
}

export function ReissueForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(reissueInvite, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className={btn2Cls}>New invite link</button>
      <FormError message={state?.error} />
      {state?.link && <LinkBox link={state.link} />}
    </form>
  );
}
