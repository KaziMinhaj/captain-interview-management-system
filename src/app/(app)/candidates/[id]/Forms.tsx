"use client";

import { useState, useTransition } from "react";
import { ActionForm, type ActionState } from "@/components/ActionForm";
import { FormError, FormNotice } from "@/components/AuthCard";
import { DatePicker, SelectField } from "@/components/fields";
import { FileUploader } from "@/components/FileUploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addDocuments, addRemark, addTag, changeStatus, reactivate } from "./actions";

type Opt = { id: string; name: string };

export function StatusForm(props: {
  candidateId: string;
  applicationId: string;
  currentStageId: string;
  stages: { id: string; name: string; kind: string }[];
  reasons: Opt[];
}) {
  const [stageId, setStageId] = useState("");
  const kind = props.stages.find((s) => s.id === stageId)?.kind;
  const reject = kind === "REJECTED" || kind === "WITHDRAWN";
  const comment = reject || kind === "WAITING";
  const id = `st-${props.applicationId}`;
  return (
    <ActionForm action={changeStatus} className="mt-3 grid gap-3 sm:grid-cols-4 sm:items-end">
      <input type="hidden" name="candidateId" value={props.candidateId} />
      <input type="hidden" name="applicationId" value={props.applicationId} />
      <div className="space-y-1.5">
        <Label htmlFor={id}>Change status</Label>
        <SelectField
          id={id}
          name="toStageId"
          options={props.stages.filter((s) => s.id !== props.currentStageId).map((s) => ({ value: s.id, label: s.name }))}
          onValueChange={setStageId}
        />
      </div>
      {reject && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-r`}>Reason *</Label>
          <SelectField id={`${id}-r`} name="reasonId" options={props.reasons.map((r) => ({ value: r.id, label: r.name }))} />
        </div>
      )}
      {kind === "WAITING" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-f`}>Follow-up date</Label>
          <DatePicker id={`${id}-f`} name="followUpDate" />
        </div>
      )}
      <div className={comment ? "space-y-1.5 sm:col-span-4" : "space-y-1.5"}>
        <Label htmlFor={`${id}-c`}>Comment{kind === "REJECTED" || kind === "WAITING" ? " *" : ""}</Label>
        <Textarea id={`${id}-c`} name="comment" rows={comment ? 2 : 1} required={kind === "REJECTED" || kind === "WAITING"} />
      </div>
      <div><Button type="submit" disabled={!stageId}>Move</Button></div>
    </ActionForm>
  );
}

export function ReactivateForm(props: { candidateId: string; applicationId: string; jobs: { id: string; title: string }[]; defaultJobId: string }) {
  return (
    <ActionForm action={reactivate} className="mt-3 flex flex-wrap items-end gap-3 rounded-lg bg-muted p-3">
      <input type="hidden" name="candidateId" value={props.candidateId} />
      <input type="hidden" name="applicationId" value={props.applicationId} />
      <div className="w-56 space-y-1.5">
        <Label htmlFor={`re-${props.applicationId}`}>Reactivate for position</Label>
        <SelectField
          id={`re-${props.applicationId}`}
          name="jobId"
          options={props.jobs.map((j) => ({ value: j.id, label: j.title }))}
          defaultValue={props.jobs.some((j) => j.id === props.defaultJobId) ? props.defaultJobId : ""}
        />
      </div>
      <div className="min-w-48 flex-1 space-y-1.5">
        <Label htmlFor={`rec-${props.applicationId}`}>Comment</Label>
        <Input id={`rec-${props.applicationId}`} name="comment" />
      </div>
      <Button type="submit">Reactivate (new application dated today)</Button>
    </ActionForm>
  );
}

export function RemarkForm({ candidateId }: { candidateId: string }) {
  return (
    <ActionForm action={addRemark} className="space-y-3">
      <input type="hidden" name="candidateId" value={candidateId} />
      <div className="flex flex-wrap gap-3">
        <div className="w-36 space-y-1.5">
          <Label htmlFor="rm-type">Type</Label>
          <SelectField id="rm-type" name="type" defaultValue="NOTE" options={[{ value: "NOTE", label: "Note" }, { value: "CALL", label: "Call" }, { value: "INTERVIEW", label: "Interview" }]} />
        </div>
        <div className="min-w-60 flex-1 space-y-1.5">
          <Label htmlFor="rm-body">Remark</Label>
          <Textarea id="rm-body" name="body" rows={2} required />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Remarks cannot be edited or deleted. Add a new remark to correct one.</p>
      <Button type="submit">Add remark</Button>
    </ActionForm>
  );
}

export function DocumentForm(props: { candidateId: string; storageMode: "blob" | "local" }) {
  const [type, setType] = useState("CV");
  const [msg, setMsg] = useState<ActionState>();
  const [pending, start] = useTransition();
  // Files are saved to the profile as soon as they finish uploading; no extra button.
  const save = (items: { key: string; name: string }[]) =>
    start(async () => {
      const fd = new FormData();
      fd.set("candidateId", props.candidateId);
      fd.set("files", JSON.stringify(items.map((i) => ({ key: i.key, name: i.name, type }))));
      setMsg(await addDocuments(undefined, fd));
    });
  return (
    <div className="space-y-3">
      <FormError message={msg?.error} />
      {msg?.ok && <FormNotice>{msg.ok}</FormNotice>}
      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="doc-type">Document type</Label>
        <SelectField
          id="doc-type"
          name="docType"
          defaultValue="CV"
          onValueChange={setType}
          options={[
            { value: "CV", label: "CV" },
            { value: "CERTIFICATE", label: "Certificate" },
            { value: "ID_COPY", label: "ID copy" },
            { value: "OFFER_LETTER", label: "Offer letter" },
            { value: "OTHER", label: "Other" },
          ]}
        />
      </div>
      <FileUploader mode={props.storageMode} onComplete={save} />
      {pending && <p role="status" className="text-sm text-muted-foreground">Adding to profile...</p>}
    </div>
  );
}

export function TagForm({ candidateId }: { candidateId: string }) {
  return (
    <ActionForm action={addTag} className="flex gap-2">
      <input type="hidden" name="candidateId" value={candidateId} />
      <Input name="name" aria-label="New tag" placeholder="Add skill or tag" maxLength={40} list="all-tags" />
      <Button type="submit" variant="outline">Add</Button>
    </ActionForm>
  );
}
