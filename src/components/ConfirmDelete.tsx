"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type ConfirmState = { error?: string } | undefined;

/** A "Remove" button that asks for confirmation, then runs a server action with the given hidden fields. */
export function ConfirmDelete({
  title,
  description,
  action,
  fields,
  label = "Remove",
}: {
  title: string;
  description: string;
  action: (prev: ConfirmState, form: FormData) => Promise<ConfirmState>;
  fields: Record<string, string>;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" size="sm" />}>
        <Trash2 /> {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        <form action={formAction} id="confirm-delete-form">
          {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button type="submit" form="confirm-delete-form" variant="destructive" disabled={pending}>{pending ? "Removing..." : label}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
