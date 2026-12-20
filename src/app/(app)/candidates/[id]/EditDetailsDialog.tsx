"use client";

import { useActionState, useState } from "react";
import { Pencil } from "lucide-react";
import { FormError } from "@/components/AuthCard";
import { CheckboxField, SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateDetails } from "./actions";

type Fields = {
  id: string;
  name: string; phone: string; email: string; currentEmployer: string; yearsExperience: string;
  education: string; expectedSalary: string; noticePeriod: string; paperLocation: string;
  linkedinUrl: string; portfolioUrl: string; sourceId: string; doNotRehire: boolean;
};

const TEXT = [
  ["name", "Name", "text"], ["phone", "Phone", "tel"], ["email", "Email", "email"],
  ["currentEmployer", "Current employer", "text"], ["yearsExperience", "Years of experience", "number"],
  ["education", "Education", "text"], ["expectedSalary", "Expected salary", "number"],
  ["noticePeriod", "Notice period", "text"], ["paperLocation", "Paper CV location", "text"],
  ["linkedinUrl", "LinkedIn", "url"], ["portfolioUrl", "Portfolio", "url"],
] as const;

export function EditDetailsDialog({ candidate, sources }: { candidate: Fields; sources: { value: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil /> Edit
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit {candidate.name}</DialogTitle>
          <DialogDescription>Keep a phone number or an email.</DialogDescription>
        </DialogHeader>
        {open && <Form candidate={candidate} sources={sources} onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ candidate, sources, onClose }: { candidate: Fields; sources: { value: string; label: string }[]; onClose: () => void }) {
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof updateDetails>>, fd: FormData) => {
    const r = await updateDetails(prev, fd);
    if (r?.ok) onClose();
    return r;
  }, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="candidateId" value={candidate.id} />
      <FormError message={state?.error} />
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT.map(([n, l, t]) => (
          <div key={n} className="space-y-1.5">
            <Label htmlFor={`d-${n}`}>{l}</Label>
            <Input id={`d-${n}`} name={n} type={t} step={t === "number" ? "any" : undefined} defaultValue={candidate[n]} />
          </div>
        ))}
        <div className="space-y-1.5">
          <Label htmlFor="d-source">Source</Label>
          <SelectField id="d-source" name="sourceId" defaultValue={candidate.sourceId} placeholder="Not set" options={[{ value: "", label: "Not set" }, ...sources]} />
        </div>
        <div className="flex items-end">
          <CheckboxField id="d-dnr" name="doNotRehire" defaultChecked={candidate.doNotRehire} label="Do not rehire" />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save details"}</Button>
      </div>
    </form>
  );
}
