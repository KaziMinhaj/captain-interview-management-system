"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import { FormError } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteUser, reissueInvite } from "./actions";

function LinkBox({ link }: { link: string }) {
  return (
    <Alert role="status" className="mt-3 border-emerald-200 bg-emerald-50 text-emerald-900">
      <AlertDescription className="space-y-1 text-inherit">
        <p className="font-medium">Invitation link (valid 7 days). Email sending is not set up yet, so send it to them yourself:</p>
        <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Invitation link" className="bg-background" />
      </AlertDescription>
    </Alert>
  );
}

export function InviteDialog({ roleOptions }: { roleOptions: { value: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus /> Create invitation
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite a user</DialogTitle>
          <DialogDescription>They get a link to set their password and sign in.</DialogDescription>
        </DialogHeader>
        {open && <InviteForm roleOptions={roleOptions} onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ onClose, roleOptions }: { onClose: () => void; roleOptions: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(inviteUser, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormError message={state?.error} />
      {state?.link ? (
        <>
          <LinkBox link={state.link} />
          <div className="flex justify-end"><Button type="button" onClick={onClose}>Done</Button></div>
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="inv-name">Name</Label>
            <Input id="inv-name" name="name" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-email">Email</Label>
            <Input id="inv-email" name="email" type="email" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inv-role">Role</Label>
            <SelectField id="inv-role" name="roleId" options={roleOptions} defaultValue={roleOptions.find((o) => o.label === "Recruiter")?.value ?? roleOptions[0]?.value} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create invitation"}</Button>
          </div>
        </>
      )}
    </form>
  );
}

export function ReissueForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(reissueInvite, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>New invite link</Button>
      <FormError message={state?.error} />
      {state?.link && <LinkBox link={state.link} />}
    </form>
  );
}
