"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { FileUploader } from "@/components/FileUploader";
import { btn2Cls, btnCls, inputCls, labelCls } from "@/components/ui";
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
      <div>
        <label htmlFor={id} className={labelCls}>Change status</label>
        <select id={id} name="toStageId" value={stageId} onChange={(e) => setStageId(e.target.value)} className={inputCls}>
          <option value="">Choose...</option>
          {props.stages.filter((s) => s.id !== props.currentStageId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {reject && (
        <div>
          <label htmlFor={`${id}-r`} className={labelCls}>Reason *</label>
          <select id={`${id}-r`} name="reasonId" required className={inputCls}>
            <option value="">Choose...</option>
            {props.reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      )}
      {kind === "WAITING" && (
        <div>
          <label htmlFor={`${id}-f`} className={labelCls}>Follow-up date</label>
          <input id={`${id}-f`} name="followUpDate" type="date" className={inputCls} />
        </div>
      )}
      <div className={comment ? "sm:col-span-4" : ""}>
        <label htmlFor={`${id}-c`} className={labelCls}>Comment{kind === "REJECTED" || kind === "WAITING" ? " *" : ""}</label>
        <textarea id={`${id}-c`} name="comment" rows={comment ? 2 : 1} required={kind === "REJECTED" || kind === "WAITING"} className={inputCls} />
      </div>
      <div><button className={btnCls} disabled={!stageId}>Move</button></div>
    </ActionForm>
  );
}

export function ReactivateForm(props: { candidateId: string; applicationId: string; jobs: { id: string; title: string }[]; defaultJobId: string }) {
  return (
    <ActionForm action={reactivate} className="mt-3 flex flex-wrap items-end gap-3 rounded-md bg-indigo-50 p-3">
      <input type="hidden" name="candidateId" value={props.candidateId} />
      <input type="hidden" name="applicationId" value={props.applicationId} />
      <div>
        <label htmlFor={`re-${props.applicationId}`} className={labelCls}>Reactivate for position</label>
        <select id={`re-${props.applicationId}`} name="jobId" defaultValue={props.jobs.some((j) => j.id === props.defaultJobId) ? props.defaultJobId : ""} className={inputCls}>
          <option value="">Choose...</option>
          {props.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
      </div>
      <div className="min-w-48 flex-1">
        <label htmlFor={`rec-${props.applicationId}`} className={labelCls}>Comment</label>
        <input id={`rec-${props.applicationId}`} name="comment" className={inputCls} />
      </div>
      <button className={btnCls}>Reactivate (new application dated today)</button>
    </ActionForm>
  );
}

export function RemarkForm({ candidateId }: { candidateId: string }) {
  return (
    <ActionForm action={addRemark} className="space-y-3">
      <input type="hidden" name="candidateId" value={candidateId} />
      <div className="flex flex-wrap gap-3">
        <div>
          <label htmlFor="rm-type" className={labelCls}>Type</label>
          <select id="rm-type" name="type" className={inputCls}>
            <option value="NOTE">Note</option><option value="CALL">Call</option><option value="INTERVIEW">Interview</option>
          </select>
        </div>
        <div className="min-w-60 flex-1">
          <label htmlFor="rm-body" className={labelCls}>Remark</label>
          <textarea id="rm-body" name="body" rows={2} required className={inputCls} />
        </div>
      </div>
      <p className="text-xs text-slate-500">Remarks cannot be edited or deleted. Add a new remark to correct one.</p>
      <button className={btnCls}>Add remark</button>
    </ActionForm>
  );
}

export function DocumentForm(props: { candidateId: string; applications: { id: string; label: string }[]; storageMode: "blob" | "local" }) {
  return (
    <ActionForm action={addDocuments} className="space-y-3">
      <input type="hidden" name="candidateId" value={props.candidateId} />
      <FileUploader mode={props.storageMode} />
      {props.applications.length > 1 && (
        <div>
          <label htmlFor="doc-app" className={labelCls}>Link to application</label>
          <select id="doc-app" name="applicationId" className={inputCls}>
            <option value="">Not linked</option>
            {props.applications.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
      )}
      <button className={btn2Cls}>Add to profile</button>
    </ActionForm>
  );
}

export function TagForm({ candidateId }: { candidateId: string }) {
  return (
    <ActionForm action={addTag} className="flex gap-2">
      <input type="hidden" name="candidateId" value={candidateId} />
      <input name="name" aria-label="New tag" placeholder="Add skill or tag" maxLength={40} list="all-tags" className={inputCls} />
      <button className={btn2Cls}>Add</button>
    </ActionForm>
  );
}
