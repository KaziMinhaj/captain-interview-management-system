"use client";

import { useActionState, useState } from "react";
import { RefreshCw } from "lucide-react";
import { FormError } from "@/components/AuthCard";
import { DatePicker, SelectField } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changeStatus } from "./actions";

type Stage = { id: string; name: string; kind: string };
type App = { id: string; title: string; currentStageId: string; currentStage: string; stages: Stage[] };

export function UpdateStatusDialog({ candidateId, apps, reasons }: { candidateId: string; apps: App[]; reasons: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" className="w-full" />}>
        <RefreshCw /> Update status
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Update status</DialogTitle>
          <DialogDescription>Choose the new status. Rejected, Waiting list and Withdrawn ask for a reason or comment.</DialogDescription>
        </DialogHeader>
        {open && (
          <div className="space-y-6">
            {apps.map((a) => (
              <Form key={a.id} candidateId={candidateId} app={a} showTitle={apps.length > 1} reasons={reasons} onDone={() => setOpen(false)} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Form({ candidateId, app, showTitle, reasons, onDone }: { candidateId: string; app: App; showTitle: boolean; reasons: { id: string; name: string }[]; onDone: () => void }) {
  const [stageId, setStageId] = useState("");
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof changeStatus>>, fd: FormData) => {
    const r = await changeStatus(prev, fd);
    if (r?.ok) onDone();
    return r;
  }, undefined);
  const kind = app.stages.find((s) => s.id === stageId)?.kind;
  const reject = kind === "REJECTED" || kind === "WITHDRAWN";
  const needsComment = kind === "REJECTED" || kind === "WAITING";
  const id = `st-${app.id}`;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="candidateId" value={candidateId} />
      <input type="hidden" name="applicationId" value={app.id} />
      {showTitle && <p className="text-sm font-medium">{app.title} <span className="font-normal text-muted-foreground">(now {app.currentStage})</span></p>}
      <FormError message={state?.error} />
      <div className="space-y-1.5">
        <Label htmlFor={id}>New status</Label>
        <SelectField id={id} name="toStageId" options={app.stages.filter((s) => s.id !== app.currentStageId).map((s) => ({ value: s.id, label: s.name }))} onValueChange={setStageId} />
      </div>
      {reject && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-r`}>Reason *</Label>
          <SelectField id={`${id}-r`} name="reasonId" options={reasons.map((r) => ({ value: r.id, label: r.name }))} />
        </div>
      )}
      {kind === "WAITING" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-f`}>Follow-up date</Label>
          <DatePicker id={`${id}-f`} name="followUpDate" />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-c`}>Comment{needsComment ? " *" : ""}</Label>
        <Textarea id={`${id}-c`} name="comment" rows={2} required={needsComment} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={!stageId || pending}>{pending ? "Saving..." : "Update status"}</Button>
      </div>
    </form>
  );
}
