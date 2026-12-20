import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtSize, safeBack } from "@/lib/format";
import { storageMode } from "@/lib/storage";
import { LinkButton } from "@/components/LinkButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { setRemarkHidden } from "./actions";
import { EditDetailsDialog } from "./EditDetailsDialog";
import { DocumentForm, ReactivateForm, RemarkForm, StatusForm } from "./Forms";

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

  const [sources, reasons, openJobs] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);

  const tz = user.timeZone;
  const canWrite = can(user, "candidate.edit");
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

  const latest = c.applications[0];
  const cv = c.documents.find((d) => d.type === "CV");
  const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  const row = (label: string, value: ReactNode) => (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right">{value || "-"}</dd>
    </div>
  );
  const link = (url: string | null) => (url ? <a className="text-primary hover:underline" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a> : null);

  return (
    <div className="space-y-4">
      <LinkButton href={back} variant="link" size="sm" className="-ml-2">← Back to Candidates</LinkButton>

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 text-center">
              {canWrite && (
                <div className="flex w-full justify-end">
                  <EditDetailsDialog
                    sources={sources.map((x) => ({ value: x.id, label: x.name }))}
                    candidate={{
                      id: c.id, name: c.name, phone: c.phone ?? "", email: c.email ?? "", currentEmployer: c.currentEmployer ?? "",
                      yearsExperience: c.yearsExperience?.toString() ?? "", education: c.education ?? "", expectedSalary: c.expectedSalary?.toString() ?? "",
                      noticePeriod: c.noticePeriod ?? "", paperLocation: c.paperLocation ?? "", linkedinUrl: c.linkedinUrl ?? "",
                      portfolioUrl: c.portfolioUrl ?? "", sourceId: c.sourceId ?? "", doNotRehire: c.doNotRehire,
                    }}
                  />
                </div>
              )}
              <Avatar className="size-20"><AvatarFallback className="text-2xl">{initials}</AvatarFallback></Avatar>
              <h1 className="text-xl font-semibold">{c.name}</h1>
              <div className="flex flex-wrap justify-center gap-2">
                {latest && <StatusBadge name={latest.stage.name} kind={latest.stage.kind} />}
                {c.doNotRehire && <Badge variant="destructive">Do not rehire</Badge>}
              </div>
              {latest && (
                <p className="text-sm text-muted-foreground">
                  Applied on <span className="font-medium text-foreground">{fmtDate(latest.applyDate)}</span>
                  {latest.source ? ` via ${latest.source.name}` : ""} for {latest.job.title}
                </p>
              )}
              <div className="grid w-full grid-cols-2 gap-2 rounded-lg bg-muted p-3 text-sm">
                <div><div className="font-medium">{c.yearsExperience?.toString() ?? "-"}</div><div className="text-xs text-muted-foreground">Years experience</div></div>
                <div><div className="font-medium">{c.noticePeriod || "-"}</div><div className="text-xs text-muted-foreground">Notice period</div></div>
              </div>
              {cv && <LinkButton href={`/api/files/${cv.id}?download=1`} prefetch={false} className="w-full">Download latest CV</LinkButton>}
            </CardContent>
            <Separator />
            <CardContent>
              <h2 className="mb-1 text-sm font-semibold">Contact and profile</h2>
              <dl className="divide-y">
                {row("Phone", c.phone)}
                {row("Email", c.email)}
                {row("Current employer", c.currentEmployer)}
                {row("Education", c.education)}
                {row("Expected salary", c.expectedSalary?.toString())}
                {row("Source", c.source?.name)}
                {row("Paper CV", c.paperLocation)}
                {row("LinkedIn", link(c.linkedinUrl))}
                {row("Portfolio", link(c.portfolioUrl))}
              </dl>
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0 space-y-4">
          <Card aria-labelledby="app-h">
            <CardHeader><CardTitle id="app-h">Status and applications</CardTitle></CardHeader>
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

          <Tabs defaultValue="documents">
            <TabsList>
              <TabsTrigger value="documents">Documents ({c.documents.length})</TabsTrigger>
              <TabsTrigger value="remarks">Remarks ({remarks.length})</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
            </TabsList>

            <TabsContent value="documents">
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
                            {d.id === cv?.id && <StatusBadge name="Latest CV" kind="HIRED" />}
                            <LinkButton variant="outline" size="sm" href={`/api/files/${d.id}?download=1`} prefetch={false}>Download</LinkButton>
                          </div>
                        </div>
                      </li>
                    ))}
                    {c.documents.length === 0 && <li className="py-2 text-sm text-muted-foreground">No documents yet.</li>}
                  </ul>
                  {canWrite && (
                    <div className="mt-4 border-t pt-4">
                      <h3 className="mb-2 text-sm font-medium">Add a file (a newer CV never replaces the older one). It is saved as soon as it uploads.</h3>
                      <DocumentForm candidateId={c.id} storageMode={mode} />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="remarks">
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
            </TabsContent>

            <TabsContent value="timeline">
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
            </TabsContent>
          </Tabs>
        </div>

      </div>
    </div>
  );
}
