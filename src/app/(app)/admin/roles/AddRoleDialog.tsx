"use client";

import { useActionState, useState } from "react";
import { ShieldPlus } from "lucide-react";
import { FormError } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createRole } from "./actions";

export function AddRoleDialog({ roles }: { roles: { value: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <ShieldPlus /> Add role
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a role</DialogTitle>
          <DialogDescription>You choose what the role can do on the next screen.</DialogDescription>
        </DialogHeader>
        {open && <Form roles={roles} onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ roles, onClose }: { roles: { value: string; label: string }[]; onClose: () => void }) {
  const [state, action, pending] = useActionState(createRole, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state?.error} />
      <div className="space-y-1.5">
        <Label htmlFor="role-name">Name</Label>
        <Input id="role-name" name="name" required maxLength={60} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="role-desc">Description</Label>
        <Input id="role-desc" name="description" maxLength={200} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="role-copy">Start from</Label>
        <SelectField id="role-copy" name="copyFrom" placeholder="Nothing (no permissions)" options={[{ value: "", label: "Nothing (no permissions)" }, ...roles]} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create role"}</Button>
      </div>
    </form>
  );
}
