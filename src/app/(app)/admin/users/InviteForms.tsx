"use client";

import { useActionState } from "react";
import { FormError } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLES } from "@/lib/roles";
import { inviteUser, reissueInvite } from "./actions";

const roleOptions = ROLES.map(([value, label]) => ({ value, label }));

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

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteUser, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <div className="sm:col-span-4"><FormError message={state?.error} /></div>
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
        <SelectField id="inv-role" name="role" options={roleOptions} defaultValue="RECRUITER" />
      </div>
      <Button type="submit" disabled={pending}>Create invitation</Button>
      <div className="sm:col-span-4">{state?.link && <LinkBox link={state.link} />}</div>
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
