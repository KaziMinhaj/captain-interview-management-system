"use client";

import { useActionState, useState, useTransition } from "react";
import type { ActionState } from "@/components/ActionForm";
import { FormError, FormNotice } from "@/components/AuthCard";
import { SelectField } from "@/components/fields";
import { FileUploader } from "@/components/FileUploader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addDocuments, addRemark } from "./actions";

export function RemarkForm({ candidateId, onDone }: { candidateId: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: ActionState, fd: FormData) => {
    const r = await addRemark(prev, fd);
    if (r?.ok) onDone?.();
    return r;
  }, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="candidateId" value={candidateId} />
      <FormError message={state?.error} />
      <div className="w-40 space-y-1.5">
        <Label htmlFor="rm-type">Type</Label>
        <SelectField id="rm-type" name="type" defaultValue="NOTE" options={[{ value: "NOTE", label: "Note" }, { value: "CALL", label: "Call" }, { value: "INTERVIEW", label: "Interview" }]} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rm-body">Remark</Label>
        <Textarea id="rm-body" name="body" rows={4} required />
      </div>
      <p className="text-xs text-muted-foreground">Remarks cannot be edited. Add a new remark to correct one.</p>
      <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? "Adding..." : "Add remark"}</Button></div>
    </form>
  );
}

export function DocumentForm(props: { candidateId: string; storageMode: "blob" | "local"; onDone?: () => void; fixedType?: string }) {
  const [type, setType] = useState(props.fixedType ?? "CERTIFICATE");
  const [msg, setMsg] = useState<ActionState>();
  const [pending, start] = useTransition();
  // Files are saved to the profile as soon as they finish uploading; no extra button.
  const save = (items: { key: string; name: string }[]) =>
    start(async () => {
      const fd = new FormData();
      fd.set("candidateId", props.candidateId);
      fd.set("files", JSON.stringify(items.map((i) => ({ key: i.key, name: i.name, type }))));
      const r = await addDocuments(undefined, fd);
      setMsg(r);
      if (r?.ok) props.onDone?.();
    });
  return (
    <div className="space-y-3">
      <FormError message={msg?.error} />
      {msg?.ok && <FormNotice>{msg.ok}</FormNotice>}
      {!props.fixedType && (
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="doc-type">Document type</Label>
          <SelectField
            id="doc-type"
            name="docType"
            defaultValue="CERTIFICATE"
            onValueChange={setType}
            options={[
              { value: "CERTIFICATE", label: "Certificate" },
              { value: "ID_COPY", label: "ID copy" },
              { value: "OFFER_LETTER", label: "Offer letter" },
              { value: "OTHER", label: "Other" },
            ]}
          />
        </div>
      )}
      <FileUploader mode={props.storageMode} onComplete={save} multiple={!props.fixedType} />
      {pending && <p role="status" className="text-sm text-muted-foreground">Adding to profile...</p>}
    </div>
  );
}
