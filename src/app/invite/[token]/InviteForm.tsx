"use client";

import { useActionState } from "react";
import { FormError } from "@/components/AuthCard";
import { btnCls, inputCls, labelCls } from "@/components/ui";
import { acceptInvite } from "./actions";

export function AcceptInviteForm({ token, name }: { token: string; name: string }) {
  const [state, action, pending] = useActionState(acceptInvite, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormError message={state?.error} />
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="name" className={labelCls}>Your name</label>
        <input id="name" name="name" defaultValue={name} required className={inputCls} />
      </div>
      <div>
        <label htmlFor="password" className={labelCls}>Password (12+ characters)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required className={inputCls} />
      </div>
      <div>
        <label htmlFor="confirm" className={labelCls}>Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required className={inputCls} />
      </div>
      <button type="submit" disabled={pending} className={`${btnCls} w-full`}>Create account</button>
    </form>
  );
}
