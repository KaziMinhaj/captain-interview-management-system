"use client";

import { useActionState } from "react";
import { FormError } from "@/components/AuthCard";
import { btnCls, inputCls, labelCls } from "@/components/ui";
import { changePassword } from "./actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormError message={state?.error} />
      <div>
        <label htmlFor="current" className={labelCls}>Current password</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className={inputCls} />
      </div>
      <div>
        <label htmlFor="password" className={labelCls}>New password (12+ characters)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required className={inputCls} />
      </div>
      <div>
        <label htmlFor="confirm" className={labelCls}>Confirm new password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required className={inputCls} />
      </div>
      <button type="submit" disabled={pending} className={`${btnCls} w-full`}>Change password</button>
    </form>
  );
}
