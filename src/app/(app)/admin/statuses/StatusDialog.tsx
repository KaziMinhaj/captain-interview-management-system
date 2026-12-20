"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { FormError } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KIND_LABEL, KINDS, type StatusKind } from "@/lib/statuses";
import { saveStatus } from "./actions";

const kindOptions = KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }));

export function StatusDialog({ status }: { status?: { id: string; name: string; kind: StatusKind } }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={status ? <Button variant="outline" size="sm" /> : <Button />}>
        {status ? <><Pencil /> Edit</> : <><Plus /> Add status</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{status ? `Edit ${status.name}` : "Add a status"}</DialogTitle>
          <DialogDescription>The behaviour decides what is asked when a candidate is moved to this status.</DialogDescription>
        </DialogHeader>
        {open && <Form status={status} onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ status, onClose }: { status?: { id: string; name: string; kind: StatusKind }; onClose: () => void }) {
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof saveStatus>>, fd: FormData) => {
    const r = await saveStatus(prev, fd);
    if (r?.ok) onClose();
    return r;
  }, undefined);
  return (
    <form action={action} className="space-y-3">
      {status && <input type="hidden" name="id" value={status.id} />}
      <FormError message={state?.error} />
      <div className="space-y-1.5">
        <Label htmlFor="st-name">Name</Label>
        <Input id="st-name" name="name" required maxLength={40} defaultValue={status?.name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="st-kind">Behaviour</Label>
        <SelectField id="st-kind" name="kind" options={kindOptions} defaultValue={status?.kind ?? "ACTIVE"} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save"}</Button>
      </div>
    </form>
  );
}
