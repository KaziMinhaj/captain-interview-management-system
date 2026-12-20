"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError } from "@/components/AuthCard";
import { DatePicker, SelectField } from "@/components/fields";
import { FileUploader } from "@/components/FileUploader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCandidate, type IntakeState } from "./actions";

type Opt = { id: string; name: string };
type Stage = { name: string; kind: string };

type Props = {
  sources: Opt[];
  jobs: { id: string; title: string }[];
  stages: Stage[];
  reasons: Opt[];
  today: string;
  storageMode: "blob" | "local";
};

export function IntakeForm(props: Props) {
  const [saved, setSaved] = useState<string | null>(null);
  const [n, setN] = useState(0);
  return (
    <div className="space-y-4">
      {saved && (
        <Alert role="status" className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <AlertDescription className="text-inherit">Saved {saved}. Add the next one below.</AlertDescription>
        </Alert>
      )}
      <IntakeFormInner
        key={n}
        {...props}
        onSaved={(name) => {
          setSaved(name);
          setN((x) => x + 1);
        }}
      />
    </div>
  );
}

function IntakeFormInner(props: Props & { onSaved: (name: string) => void }) {
  const [state, action, pending] = useActionState(async (prev: IntakeState, fd: FormData) => {
    const r = await createCandidate(prev, fd);
    if (r?.saved) props.onSaved(r.saved);
    return r;
  }, undefined);
  const v = state?.values ?? {};
  // The fields below keep their own value and are re-mounted (key) when the server returns values,
  // so a post-submit form reset and the values restored from the server state agree.
  const [stageName, setStageName] = useState(props.stages[0]?.name ?? "");
  const [hasJob, setHasJob] = useState(false);
  const kind = props.stages.find((s) => s.name === stageName)?.kind ?? "ACTIVE";
  const showReason = kind === "REJECTED" || kind === "WITHDRAWN";
  const showComment = showReason || kind === "WAITING";

  return (
    <form action={action} className="space-y-4">
      <FormError message={state?.error} />
      {state?.duplicates && (
        <Alert role="alert" className="border-amber-300 bg-amber-50 text-amber-900">
          <AlertDescription className="text-inherit">
            <p className="font-medium">This person may already be in the system.</p>
            <ul className="mt-2 space-y-3">
              {state.duplicates.map((c) => (
                <li key={c.id} className="rounded border border-amber-200 bg-background p-3 text-foreground">
                  <p>
                    <Link className="font-medium text-primary underline" href={`/candidates/${c.id}`} target="_blank">{c.name}</Link>{" "}
                    {c.phone ?? ""} {c.email ?? ""}
                  </p>
                  <p className="text-muted-foreground">{c.applications} application(s){c.lastApplyDate ? `, last applied ${c.lastApplyDate.toISOString().slice(0, 10)}` : ""}</p>
                  <Button type="submit" name="resolution" value={`attach:${c.id}`} className="mt-2">
                    Add this CV to {c.name}&apos;s profile
                  </Button>
                </li>
              ))}
            </ul>
            <Button type="submit" name="resolution" value="new" variant="outline" className="mt-3">It is a different person, create a new profile</Button>
          </AlertDescription>
        </Alert>
      )}

      <div key={JSON.stringify(state?.values ?? {})} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="name">Name *</Label>
          <Input id="name" name="name" required defaultValue={v.name} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={v.phone} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={v.email} autoComplete="off" />
        </div>
        <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">Name and either phone or email are required.</p>

        <div className="space-y-1.5">
          <Label htmlFor="jobId">Position applied for *</Label>
          <SelectField
            id="jobId"
            name="jobId"
            defaultValue={v.jobId ?? ""}
            placeholder={props.jobs.length ? "Choose..." : "No open positions"}
            options={props.jobs.map((j) => ({ value: j.id, label: j.title }))}
            onValueChange={(val) => setHasJob(!!val)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="newJobTitle">Or add a new position</Label>
          <Input id="newJobTitle" name="newJobTitle" defaultValue={v.newJobTitle} disabled={hasJob} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sourceId">Source</Label>
          <SelectField id="sourceId" name="sourceId" defaultValue={v.sourceId ?? ""} placeholder="Not set" options={[{ value: "", label: "Not set" }, ...props.sources.map((s) => ({ value: s.id, label: s.name }))]} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="applyDate">Apply date</Label>
          <DatePicker id="applyDate" name="applyDate" defaultValue={v.applyDate ?? props.today} clearable={false} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="stageName">Status</Label>
          <SelectField id="stageName" name="stageName" defaultValue={v.stageName ?? props.stages[0]?.name} options={props.stages.map((s) => ({ value: s.name, label: s.name }))} onValueChange={setStageName} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="paperLocation">Where is the paper CV kept? (hard copies)</Label>
          <Input id="paperLocation" name="paperLocation" placeholder="File or box number" defaultValue={v.paperLocation} />
        </div>
        {showReason && (
          <div className="space-y-1.5">
            <Label htmlFor="reasonId">Reason *</Label>
            <SelectField id="reasonId" name="reasonId" defaultValue={v.reasonId ?? ""} options={props.reasons.map((r) => ({ value: r.id, label: r.name }))} />
          </div>
        )}
        {kind === "WAITING" && (
          <div className="space-y-1.5">
            <Label htmlFor="followUpDate">Follow-up date</Label>
            <DatePicker id="followUpDate" name="followUpDate" defaultValue={v.followUpDate} />
          </div>
        )}
        {showComment && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="comment">Comment {kind !== "WITHDRAWN" && "*"}</Label>
            <Textarea id="comment" name="comment" rows={2} required={kind !== "WITHDRAWN"} defaultValue={v.comment} />
          </div>
        )}
      </div>

      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium">CV and documents</legend>
        <FileUploader mode={props.storageMode} />
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="open" disabled={pending}>{pending ? "Saving..." : "Save"}</Button>
        <Button type="submit" name="intent" value="another" variant="outline" disabled={pending}>Save and add another</Button>
      </div>
    </form>
  );
}
