"use client";

import { useState, useTransition } from "react";
import { ActionForm, type ActionState } from "@/components/ActionForm";
import { FormError, FormNotice } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { FileUploader } from "@/components/FileUploader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addDocuments, addRemark } from "./actions";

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
