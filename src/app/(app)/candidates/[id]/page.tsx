import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtSize, safeBack } from "@/lib/format";
import { isInlinePreviewable } from "@/lib/files";
import { storageMode } from "@/lib/storage";
import { ActionForm } from "@/components/ActionForm";
import { btn2Cls, btnCls, cardCls, inputCls, labelCls } from "@/components/ui";
import { removeTag, setRemarkHidden, updateDetails } from "./actions";
import { DocumentForm, ReactivateForm, RemarkForm, StatusForm, TagForm } from "./Forms";

const DOC_LABEL: Record<string, string> = { CV: "CV", CERTIFICATE: "Certificate", ID_COPY: "ID copy", OFFER_LETTER: "Offer letter", OTHER: "Other" };

export default async function CandidateProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const back = safeBack((await searchParams).from);
  if (!(await canViewCandidate(user, id))) notFound();

  const c = await db.candidate.findUnique({
    where: { id },
    include: {
      source: true,
      tags: { include: { tag: true }, orderBy: { tag: { name: "asc" } } },
      applications: {
        orderBy: [{ applyDate: "desc" }, { createdAt: "desc" }],
        include: {
          job: { include: { pipelineTemplate: { include: { stages: { orderBy: { order: "asc" } } } } } },
          stage: true,
          source: true,
          rejectionReason: true,
          reactivations: { select: { id: true, applyDate: true } },
          stageChanges: { include: { user: true, fromStage: true, toStage: true, reason: true } },
        },
      },
      documents: { orderBy: { createdAt: "desc" }, include: { addedBy: true } },
      remarks: { orderBy: { createdAt: "desc" }, include: { author: true } },
    },
  });
  if (!c) notFound();

  const [sources, reasons, openJobs, allTags] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
  ]);

  const tz = user.timeZone;
  const canWrite = can(user, "candidate.write");
  const isAdmin = can(user, "remark.hide");
  const remarks = c.remarks.filter((r) => isAdmin || !r.hidden);
  const mode = storageMode();

  type Event = { at: Date; text: string; detail?: string | null };
  const timeline: Event[] = [
    { at: c.createdAt, text: "Profile created" },
    ...c.applications.flatMap((a) =>
      a.stageChanges.map((s) => ({
        at: s.createdAt,
        text: `${a.job.title}: ${s.fromStage ? `${s.fromStage.name} → ` : "Entered as "}${s.toStage.name} by ${s.user.name}`,
        detail: [s.reason?.name, s.comment].filter(Boolean).join(" - "),
      })),
    ),
    ...remarks.map((r) => ({ at: r.createdAt, text: `${r.type.charAt(0) + r.type.slice(1).toLowerCase()} remark by ${r.author.name}${r.hidden ? " (hidden)" : ""}`, detail: r.body })),
    ...c.documents.map((d) => ({ at: d.createdAt, text: `${DOC_LABEL[d.type]} added: ${d.fileName} (by ${d.addedBy.name})` })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const field = (label: string, value: string | null | undefined) => (
    <div><dt className="text-xs uppercase text-slate-500">{label}</dt><dd className="text-sm">{value || "-"}</dd></div>
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href={back} className="text-sm text-indigo-700 hover:underline">← Back to list</Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold text-slate-900">
          {c.name}
          {c.doNotRehire && <span className="rounded bg-red-100 px-2 py-0.5 text-sm font-medium text-red-800">Do not rehire</span>}
        </h1>
      </div>

      <datalist id="all-tags">{allTags.map((t) => <option key={t.id} value={t.name} />)}</datalist>

      <section className={cardCls} aria-labelledby="det-h">
        <h2 id="det-h" className="mb-3 font-medium">Details</h2>
        {canWrite ? (
          <ActionForm action={updateDetails} className="grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="candidateId" value={c.id} />
            {([
              ["name", "Name", c.name, "text"], ["phone", "Phone", c.phone, "tel"], ["email", "Email", c.email, "email"],
              ["currentEmployer", "Current employer", c.currentEmployer, "text"], ["yearsExperience", "Years of experience", c.yearsExperience?.toString(), "number"],
              ["education", "Education", c.education, "text"], ["expectedSalary", "Expected salary", c.expectedSalary?.toString(), "number"],
              ["noticePeriod", "Notice period", c.noticePeriod, "text"], ["paperLocation", "Paper CV location", c.paperLocation, "text"],
              ["linkedinUrl", "LinkedIn", c.linkedinUrl, "url"], ["portfolioUrl", "Portfolio", c.portfolioUrl, "url"],
            ] as const).map(([n, l, v, t]) => (
              <div key={n}>
                <label htmlFor={`d-${n}`} className={labelCls}>{l}</label>
                <input id={`d-${n}`} name={n} type={t} step={t === "number" ? "any" : undefined} defaultValue={v ?? ""} className={inputCls} />
              </div>
            ))}
            <div>
              <label htmlFor="d-source" className={labelCls}>Source</label>
              <select id="d-source" name="sourceId" defaultValue={c.sourceId ?? ""} className={inputCls}>
                <option value="">Not set</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="doNotRehire" defaultChecked={c.doNotRehire} className="size-4" /> Do not rehire
            </label>
            <div className="sm:col-span-3"><button className={btnCls}>Save details</button></div>
          </ActionForm>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-3">
            {field("Phone", c.phone)}{field("Email", c.email)}{field("Current employer", c.currentEmployer)}
            {field("Experience (years)", c.yearsExperience?.toString())}{field("Education", c.education)}
            {field("Expected salary", c.expectedSalary?.toString())}{field("Notice period", c.noticePeriod)}{field("Source", c.source?.name)}
          </dl>
        )}
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-medium">Skills and tags</h3>
          <ul className="mb-2 flex flex-wrap gap-2">
            {c.tags.map(({ tag }) => (
              <li key={tag.id} className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-sm">
                {tag.name}
                {canWrite && (
                  <form action={removeTag}>
                    <input type="hidden" name="candidateId" value={c.id} /><input type="hidden" name="tagId" value={tag.id} />
                    <button aria-label={`Remove tag ${tag.name}`} className="text-slate-500 hover:text-red-700">×</button>
                  </form>
                )}
              </li>
            ))}
            {c.tags.length === 0 && <li className="text-sm text-slate-500">No tags.</li>}
          </ul>
          {canWrite && <TagForm candidateId={c.id} />}
        </div>
      </section>

      <section className={cardCls} aria-labelledby="app-h">
        <h2 id="app-h" className="mb-3 font-medium">Applications</h2>
        <ul className="space-y-4">
          {c.applications.map((a) => {
            const canMove = can(user, "application.move", { ownsJob: a.job.hiringManagerId === user.id });
            const reactivated = a.reactivations[0];
            return (
              <li key={a.id} className="rounded-md border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{a.job.title}</p>
                  <span className="rounded bg-indigo-100 px-2 py-0.5 text-sm font-medium text-indigo-900">{a.stage.name}</span>
                </div>
                <p className="text-sm text-slate-600">
                  Applied {fmtDate(a.applyDate)}{a.source ? ` via ${a.source.name}` : ""}
                  {a.rejectionReason ? ` · Reason: ${a.rejectionReason.name}` : ""}
                  {a.stage.kind === "WAITING" && a.waitingSince ? ` · Waiting since ${fmtDate(a.waitingSince)}` : ""}
                  {a.stage.kind === "WAITING" && a.followUpDate ? ` · Follow up ${fmtDate(a.followUpDate)}` : ""}
                  {a.joiningDate ? ` · Joining ${fmtDate(a.joiningDate)}` : ""}
                  {reactivated ? ` · Reactivated on ${fmtDate(reactivated.applyDate)}` : ""}
                </p>
                {canMove && (
                  <StatusForm
                    candidateId={c.id}
                    applicationId={a.id}
                    currentStageId={a.stageId}
                    stages={a.job.pipelineTemplate.stages.map((s) => ({ id: s.id, name: s.name, kind: s.kind }))}
                    reasons={reasons}
                  />
                )}
                {canWrite && a.stage.kind === "WAITING" && !reactivated && (
                  <ReactivateForm candidateId={c.id} applicationId={a.id} jobs={openJobs} defaultJobId={a.jobId} />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={cardCls} aria-labelledby="doc-h">
        <h2 id="doc-h" className="mb-3 font-medium">Documents</h2>
        <ul className="divide-y divide-slate-100">
          {c.documents.map((d, i) => (
            <li key={d.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded bg-slate-100 px-2 py-0.5">{DOC_LABEL[d.type]}</span>
                <span className="font-medium">{d.fileName}</span>
                <span className="text-slate-500">{fmtSize(d.sizeBytes)} · {fmtDateTime(d.createdAt, tz)} · {d.addedBy.name}</span>
                {d.type === "CV" && i === c.documents.findIndex((x) => x.type === "CV") && <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900">Latest CV</span>}
                <a className={btn2Cls} href={`/api/files/${d.id}?download=1`}>Download</a>
              </div>
              {isInlinePreviewable(d.mimeType) && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-indigo-700">Preview</summary>
                  {d.mimeType === "application/pdf" ? (
                    <iframe title={`Preview of ${d.fileName}`} src={`/api/files/${d.id}`} className="mt-2 h-[600px] w-full rounded border border-slate-200" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt={`Preview of ${d.fileName}`} src={`/api/files/${d.id}`} className="mt-2 max-h-[600px] rounded border border-slate-200" />
                  )}
                </details>
              )}
            </li>
          ))}
          {c.documents.length === 0 && <li className="py-2 text-sm text-slate-500">No documents yet.</li>}
        </ul>
        {canWrite && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-medium">Add a file (a newer CV never replaces the older one)</h3>
            <DocumentForm
              candidateId={c.id}
              storageMode={mode}
              applications={c.applications.map((a) => ({ id: a.id, label: `${a.job.title} (${fmtDate(a.applyDate)})` }))}
            />
          </div>
        )}
      </section>

      <section className={cardCls} aria-labelledby="rem-h">
        <h2 id="rem-h" className="mb-3 font-medium">Remarks</h2>
        <RemarkForm candidateId={c.id} />
        <ul className="mt-4 space-y-3">
          {remarks.map((r) => (
            <li key={r.id} className={`rounded-md border p-3 text-sm ${r.hidden ? "border-dashed border-slate-300 bg-slate-50 text-slate-500" : "border-slate-200"}`}>
              <p className="text-xs text-slate-500">
                {r.type.charAt(0) + r.type.slice(1).toLowerCase()} · {r.author.name} · {fmtDateTime(r.createdAt, tz)}{r.hidden ? " · hidden by admin" : ""}
              </p>
              <p className="whitespace-pre-wrap">{r.body}</p>
              {isAdmin && (
                <form action={setRemarkHidden} className="mt-2">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="hidden" value={String(!r.hidden)} />
                  <button className={btn2Cls}>{r.hidden ? "Unhide" : "Hide"}</button>
                </form>
              )}
            </li>
          ))}
          {remarks.length === 0 && <li className="text-sm text-slate-500">No remarks yet.</li>}
        </ul>
      </section>

      <section className={cardCls} aria-labelledby="tl-h">
        <h2 id="tl-h" className="mb-3 font-medium">Timeline</h2>
        <ol className="space-y-3 border-l border-slate-200 pl-4">
          {timeline.map((e, i) => (
            <li key={i} className="text-sm">
              <p className="text-xs text-slate-500">{fmtDateTime(e.at, tz)}</p>
              <p>{e.text}</p>
              {e.detail && <p className="whitespace-pre-wrap text-slate-600">{e.detail}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
