"use client";

import { useActionState, type ReactNode } from "react";
import { FormError, FormNotice } from "@/components/AuthCard";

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
      {state?.ok && <FormNotice>{state.ok}</FormNotice>}
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
    </form>
  );
}
