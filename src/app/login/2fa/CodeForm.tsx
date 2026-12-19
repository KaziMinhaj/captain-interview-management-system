"use client";

import { useActionState } from "react";
import { FormError } from "@/components/AuthCard";
import { btnCls, inputCls, labelCls } from "@/components/ui";
import type { FormState } from "../actions";

export function CodeForm({ action, submitLabel }: { action: (s: FormState, f: FormData) => Promise<FormState>; submitLabel: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <FormError message={state?.error} />
      <div>
        <label htmlFor="code" className={labelCls}>6-digit code</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="\s*\d{3}\s?\d{3}\s*" className={inputCls} />
      </div>
      <button type="submit" disabled={pending} className={`${btnCls} w-full`}>{submitLabel}</button>
    </form>
  );
}
