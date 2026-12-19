"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError } from "@/components/AuthCard";
import { FileUploader } from "@/components/FileUploader";
import { btn2Cls, btnCls, inputCls, labelCls } from "@/components/ui";
import { createCandidate } from "./actions";

type Opt = { id: string; name: string };
type Stage = { name: string; kind: string };

export function IntakeForm(props: {
  sources: Opt[];
  jobs: { id: string; title: string }[];
  stages: Stage[];
  reasons: Opt[];
  today: string;
  storageMode: "blob" | "local";
}) {
  const [state, action, pending] = useActionState(createCandidate, undefined);
  const v = state?.values ?? {};
  // The selects below are uncontrolled (defaultValue) so React's post-submit form reset and the
  // values restored from the server state agree. State only drives which extra fields show.
  const [stageName, setStageName] = useState("Applied");
  const [hasJob, setHasJob] = useState(false);
  const kind = props.stages.find((s) => s.name === stageName)?.kind ?? "ACTIVE";
  const showReason = kind === "REJECTED" || kind === "WITHDRAWN";
  const showComment = showReason || kind === "WAITING";

  return (
    <form action={action} className="space-y-4">
      <FormError message={state?.error} />
      {state?.duplicates && (
        <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium text-amber-900">This person may already be in the system.</p>
          <ul className="mt-2 space-y-3">
            {state.duplicates.map((c) => (
              <li key={c.id} className="rounded border border-amber-200 bg-white p-3">
                <p><Link className="font-medium text-indigo-700 underline" href={`/candidates/${c.id}`} target="_blank">{c.name}</Link>
                  {" "}{c.phone ?? ""} {c.email ?? ""}</p>
                <p className="text-slate-600">{c.applications} application(s){c.lastApplyDate ? `, last applied ${c.lastApplyDate.toISOString().slice(0, 10)}` : ""}</p>
                <button type="submit" name="resolution" value={`attach:${c.id}`} className={`${btnCls} mt-2`}>
                  Add this CV to {c.name}&apos;s profile
                </button>
              </li>
            ))}
          </ul>
          <button type="submit" name="resolution" value="new" className={`${btn2Cls} mt-3`}>It is a different person, create a new profile</button>
        </div>
      )}

      <div key={JSON.stringify(state?.values ?? {})} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className={labelCls}>Name *</label>
          <input id="name" name="name" required defaultValue={v.name} autoComplete="off" className={inputCls} />
        </div>
        <div>
          <label htmlFor="phone" className={labelCls}>Phone</label>
          <input id="phone" name="phone" type="tel" defaultValue={v.phone} autoComplete="off" className={inputCls} />
        </div>
        <div>
          <label htmlFor="email" className={labelCls}>Email</label>
          <input id="email" name="email" type="email" defaultValue={v.email} autoComplete="off" className={inputCls} />
        </div>
        <p className="-mt-2 text-xs text-slate-500 sm:col-span-2">Name and either phone or email are required.</p>

        <div>
          <label htmlFor="jobId" className={labelCls}>Position applied for *</label>
          <select id="jobId" name="jobId" defaultValue={v.jobId ?? ""} onChange={(e) => setHasJob(!!e.target.value)} className={inputCls}>
            <option value="">{props.jobs.length ? "Choose..." : "No open positions"}</option>
            {props.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="newJobTitle" className={labelCls}>Or add a new position</label>
          <input id="newJobTitle" name="newJobTitle" defaultValue={v.newJobTitle} disabled={hasJob} className={inputCls} />
        </div>

        <div>
          <label htmlFor="sourceId" className={labelCls}>Source</label>
          <select id="sourceId" name="sourceId" defaultValue={v.sourceId ?? ""} className={inputCls}>
            <option value="">Not set</option>
            {props.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="applyDate" className={labelCls}>Apply date</label>
          <input id="applyDate" name="applyDate" type="date" required defaultValue={v.applyDate ?? props.today} className={inputCls} />
        </div>

        <div>
          <label htmlFor="stageName" className={labelCls}>Status</label>
          <select id="stageName" name="stageName" defaultValue={v.stageName ?? "Applied"} onChange={(e) => setStageName(e.target.value)} className={inputCls}>
            {props.stages.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        {showReason && (
          <div>
            <label htmlFor="reasonId" className={labelCls}>Reason *</label>
            <select id="reasonId" name="reasonId" defaultValue={v.reasonId ?? ""} required className={inputCls}>
              <option value="">Choose...</option>
              {props.reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        )}
        {kind === "WAITING" && (
          <div>
            <label htmlFor="followUpDate" className={labelCls}>Follow-up date</label>
            <input id="followUpDate" name="followUpDate" type="date" defaultValue={v.followUpDate} className={inputCls} />
          </div>
        )}
        {showComment && (
          <div className="sm:col-span-2">
            <label htmlFor="comment" className={labelCls}>Comment {kind !== "WITHDRAWN" && "*"}</label>
            <textarea id="comment" name="comment" rows={2} required={kind !== "WITHDRAWN"} defaultValue={v.comment} className={inputCls} />
          </div>
        )}
        <div className="sm:col-span-2">
          <label htmlFor="paperLocation" className={labelCls}>Where is the paper CV kept? (hard copies)</label>
          <input id="paperLocation" name="paperLocation" placeholder="File or box number" defaultValue={v.paperLocation} className={inputCls} />
        </div>
      </div>

      <fieldset>
        <legend className={labelCls}>CV and documents</legend>
        <FileUploader mode={props.storageMode} />
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <button type="submit" name="intent" value="open" disabled={pending} className={btnCls}>{pending ? "Saving..." : "Save"}</button>
        <button type="submit" name="intent" value="another" disabled={pending} className={btn2Cls}>Save and add another</button>
      </div>
    </form>
  );
}
