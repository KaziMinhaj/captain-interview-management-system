import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtSize, safeBack } from "@/lib/format";
import { isInlinePreviewable } from "@/lib/files";
import { storageMode } from "@/lib/storage";
import { ActionForm } from "@/components/ActionForm";
import { CheckboxField, SelectField } from "@/components/fields";
import { LinkButton } from "@/components/LinkButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
    <div><dt className="text-xs uppercase text-muted-foreground">{label}</dt><dd className="text-sm">{value || "-"}</dd></div>
  );

  return (
    <div className="space-y-6">
      <div>
        <LinkButton href={back} variant="link" size="sm" className="-ml-2">← Back to list</LinkButton>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold">
          {c.name}
          {c.doNotRehire && <Badge variant="destructive">Do not rehire</Badge>}
        </h1>
      </div>

      <datalist id="all-tags">{allTags.map((t) => <option key={t.id} value={t.name} />)}</datalist>

      <Card aria-labelledby="det-h">
        <CardHeader><CardTitle id="det-h">Details</CardTitle></CardHeader>
        <CardContent>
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
              <div key={n} className="space-y-1.5">
                <Label htmlFor={`d-${n}`}>{l}</Label>
                <Input id={`d-${n}`} name={n} type={t} step={t === "number" ? "any" : undefined} defaultValue={v ?? ""} />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="d-source">Source</Label>
              <SelectField id="d-source" name="sourceId" defaultValue={c.sourceId ?? ""} placeholder="Not set" options={[{ value: "", label: "Not set" }, ...sources.map((s) => ({ value: s.id, label: s.name }))]} />
            </div>
            <div className="flex items-end sm:col-span-2">
              <CheckboxField id="d-dnr" name="doNotRehire" defaultChecked={c.doNotRehire} label="Do not rehire" />
            </div>
            <div className="sm:col-span-3"><Button type="submit">Save details</Button></div>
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
              <li key={tag.id}>
                <Badge variant="secondary" className="h-6 gap-1 pr-1">
                  {tag.name}
                  {canWrite && (
                    <form action={removeTag}>
                      <input type="hidden" name="candidateId" value={c.id} /><input type="hidden" name="tagId" value={tag.id} />
                      <Button type="submit" variant="ghost" size="icon-xs" aria-label={`Remove tag ${tag.name}`}>×</Button>
                    </form>
                  )}
                </Badge>
              </li>
            ))}
            {c.tags.length === 0 && <li className="text-sm text-muted-foreground">No tags.</li>}
          </ul>
          {canWrite && <TagForm candidateId={c.id} />}
        </div>
        </CardContent>
      </Card>

      <Card aria-labelledby="app-h">
        <CardHeader><CardTitle id="app-h">Applications</CardTitle></CardHeader>
        <CardContent>
        <ul className="space-y-4">
          {c.applications.map((a) => {
            const canMove = can(user, "application.move", { ownsJob: a.job.hiringManagerId === user.id });
            const reactivated = a.reactivations[0];
            return (
              <li key={a.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{a.job.title}</p>
                  <StatusBadge name={a.stage.name} kind={a.stage.kind} />
                </div>
                <p className="text-sm text-muted-foreground">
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
        </CardContent>
      </Card>

      <Card aria-labelledby="doc-h">
        <CardHeader><CardTitle id="doc-h">Documents</CardTitle></CardHeader>
        <CardContent>
        <ul>
          {c.documents.map((d, i) => (
            <li key={d.id}>
              {i > 0 && <Separator />}
              <div className="py-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="outline">{DOC_LABEL[d.type]}</Badge>
                <span className="font-medium">{d.fileName}</span>
                <span className="text-muted-foreground">{fmtSize(d.sizeBytes)} · {fmtDateTime(d.createdAt, tz)} · {d.addedBy.name}</span>
                {d.type === "CV" && i === c.documents.findIndex((x) => x.type === "CV") && <StatusBadge name="Latest CV" kind="HIRED" />}
                <LinkButton variant="outline" size="sm" href={`/api/files/${d.id}?download=1`} prefetch={false}>Download</LinkButton>
              </div>
              {isInlinePreviewable(d.mimeType) && (
                <Accordion className="mt-1">
                  <AccordionItem value="preview">
                    <AccordionTrigger className="py-2 text-sm">Preview</AccordionTrigger>
                    <AccordionContent>
                      {d.mimeType === "application/pdf" ? (
                        <iframe title={`Preview of ${d.fileName}`} src={`/api/files/${d.id}`} className="h-[600px] w-full rounded border" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img alt={`Preview of ${d.fileName}`} src={`/api/files/${d.id}`} className="max-h-[600px] rounded border" />
                      )}
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}
              </div>
            </li>
          ))}
          {c.documents.length === 0 && <li className="py-2 text-sm text-muted-foreground">No documents yet.</li>}
        </ul>
        {canWrite && (
          <div className="mt-4 border-t pt-4">
            <h3 className="mb-2 text-sm font-medium">Add a file (a newer CV never replaces the older one)</h3>
            <DocumentForm
              candidateId={c.id}
              storageMode={mode}
              applications={c.applications.map((a) => ({ id: a.id, label: `${a.job.title} (${fmtDate(a.applyDate)})` }))}
            />
          </div>
        )}
        </CardContent>
      </Card>

      <Card aria-labelledby="rem-h">
        <CardHeader><CardTitle id="rem-h">Remarks</CardTitle></CardHeader>
        <CardContent>
        <RemarkForm candidateId={c.id} />
        <ul className="mt-4 space-y-3">
          {remarks.map((r) => (
            <li key={r.id} className={`rounded-lg border p-3 text-sm ${r.hidden ? "border-dashed bg-muted text-muted-foreground" : ""}`}>
              <p className="text-xs text-muted-foreground">
                {r.type.charAt(0) + r.type.slice(1).toLowerCase()} · {r.author.name} · {fmtDateTime(r.createdAt, tz)}{r.hidden ? " · hidden by admin" : ""}
              </p>
              <p className="whitespace-pre-wrap">{r.body}</p>
              {isAdmin && (
                <form action={setRemarkHidden} className="mt-2">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="hidden" value={String(!r.hidden)} />
                  <Button type="submit" variant="outline" size="sm">{r.hidden ? "Unhide" : "Hide"}</Button>
                </form>
              )}
            </li>
          ))}
          {remarks.length === 0 && <li className="text-sm text-muted-foreground">No remarks yet.</li>}
        </ul>
        </CardContent>
      </Card>

      <Card aria-labelledby="tl-h">
        <CardHeader><CardTitle id="tl-h">Timeline</CardTitle></CardHeader>
        <CardContent>
        <ol className="space-y-3 border-l pl-4">
          {timeline.map((e, i) => (
            <li key={i} className="text-sm">
              <p className="text-xs text-muted-foreground">{fmtDateTime(e.at, tz)}</p>
              <p>{e.text}</p>
              {e.detail && <p className="whitespace-pre-wrap text-muted-foreground">{e.detail}</p>}
            </li>
          ))}
        </ol>
        </CardContent>
      </Card>
    </div>
  );
}
