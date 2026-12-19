"use client";

import { useActionState, type ReactNode } from "react";
import { FormError } from "@/components/AuthCard";

export type ActionState = { error?: string; ok?: string } | undefined;

/** Wraps a server action that returns { error } or { ok }, showing the message above the fields. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      <FormError message={state?.error} />
      {state?.ok && <p role="status" className="mb-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{state.ok}</p>}
      <fieldset disabled={pending} className="contents">{children}</fieldset>
    </form>
  );
}
