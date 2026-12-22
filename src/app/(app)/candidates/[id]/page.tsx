import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Download, FileImage, FileText, FileType } from "lucide-react";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { daysSince, fmtDate, fmtDateTime, fmtSize, safeBack } from "@/lib/format";
import { storageMode } from "@/lib/storage";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { LinkButton } from "@/components/LinkButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { removeDocument, removeRemark } from "./actions";
import { RemarkForm } from "./Forms";
import { StatusStepper } from "./StatusStepper";
import { UploadCvDialog } from "./UploadCvDialog";
import { AddDocumentDialog } from "./AddDocumentDialog";
import { EditDetailsDialog } from "./EditDetailsDialog";
import { UpdateStatusDialog } from "./UpdateStatusDialog";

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
          stageChanges: { include: { user: true, fromStage: true, toStage: true, reason: true } },
        },
      },
      documents: { orderBy: { createdAt: "desc" }, include: { addedBy: true } },
      remarks: { orderBy: { createdAt: "desc" }, include: { author: true } },
    },
  });
  if (!c) notFound();

  const [sources, reasons] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  const tz = user.timeZone;
  const canWrite = can(user, "candidate.edit");
  const isAdmin = can(user, "remark.hide");
  const remarks = c.remarks.filter((r) => !r.hidden);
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
  const statusApps = c.applications
    .filter((a) => can(user, "application.move", { ownsJob: a.job.hiringManagerId === user.id }))
    .map((a) => ({
      id: a.id,
      title: a.job.title,
      currentStageId: a.stageId,
      currentStage: a.stage.name,
      stages: a.job.pipelineTemplate.stages.map((x) => ({ id: x.id, name: x.name, kind: x.kind })),
    }));
  const cv = c.documents.find((d) => d.type === "CV");
  const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  const row = (label: string, value: ReactNode) =>
    value ? (
      <div className="flex items-start justify-between gap-3 border-b py-2 text-sm last:border-b-0">
        <dt className="shrink-0 text-muted-foreground">{label}</dt>
        <dd className="min-w-0 break-words text-right">{value}</dd>
      </div>
    ) : null;
  const link = (url: string | null) => (url ? <a className="text-primary hover:underline" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a> : null);
  const fact = (label: string, value: ReactNode) =>
    value ? (
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-medium">{value}</div>
      </div>
    ) : null;
  const enteredAt: Record<string, Date> = {};
  for (const sc of latest?.stageChanges ?? []) {
    if (!enteredAt[sc.toStageId] || sc.createdAt > enteredAt[sc.toStageId]) enteredAt[sc.toStageId] = sc.createdAt;
  }
  const inStatusSince = latest ? (enteredAt[latest.stageId] ?? latest.applyDate) : null;
  const years = c.yearsExperience?.toString();
  const hasPersonal = !!(c.phone || c.email || c.currentEmployer || c.expectedSalary || c.linkedinUrl || c.portfolioUrl || c.paperLocation);
  const showApplications = c.applications.length > 1;
  const recent = timeline.slice(0, 3);
  const hasEducation = !!(c.education || years);

  return (
    <div className="space-y-4">
      <LinkButton href={back} variant="link" size="sm" className="-ml-2">← Back to Candidates</LinkButton>

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar className="size-16"><AvatarFallback className="text-xl">{initials}</AvatarFallback></Avatar>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold">{c.name}</h1>
                  {latest && <StatusBadge name={latest.stage.name} kind={latest.stage.kind} />}
                  {c.doNotRehire && <Badge variant="destructive">Do not rehire</Badge>}
                </div>
                {(c.currentEmployer || c.education) && (
                  <p className="text-sm text-muted-foreground">{[c.currentEmployer, c.education].filter(Boolean).join(" \u00b7 ")}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cv ? (
                <LinkButton href={`/api/files/${cv.id}?download=1`} prefetch={false}><Download /> Download CV</LinkButton>
              ) : (
                canWrite && <UploadCvDialog candidateId={c.id} storageMode={mode} />
              )}
              {statusApps.length > 0 && <UpdateStatusDialog candidateId={c.id} apps={statusApps} reasons={reasons} />}
              {canWrite && (
                <EditDetailsDialog
                  sources={sources.map((x) => ({ value: x.id, label: x.name }))}
                  candidate={{
                    id: c.id, name: c.name, phone: c.phone ?? "", email: c.email ?? "", currentEmployer: c.currentEmployer ?? "",
                    yearsExperience: c.yearsExperience?.toString() ?? "", education: c.education ?? "", expectedSalary: c.expectedSalary?.toString() ?? "",
                    noticePeriod: c.noticePeriod ?? "", paperLocation: c.paperLocation ?? "", linkedinUrl: c.linkedinUrl ?? "",
                    portfolioUrl: c.portfolioUrl ?? "", sourceId: c.sourceId ?? "", doNotRehire: c.doNotRehire,
                  }}
                />
              )}
            </div>
          </div>

          {latest && (
            <>
              <div className="flex flex-wrap gap-x-10 gap-y-3">
                {fact("Applied on", fmtDate(latest.applyDate))}
                {fact("Job applied", latest.job.title)}
                {fact("Source", latest.source?.name ?? c.source?.name)}
                {fact("Years experience", years)}
                {fact("Notice period", c.noticePeriod)}
                {fact("Reason", latest.rejectionReason?.name)}
                {fact("Joining date", latest.joiningDate ? fmtDate(latest.joiningDate) : null)}
              </div>
              <StatusStepper
                statuses={latest.job.pipelineTemplate.stages.map((x) => ({ id: x.id, name: x.name, kind: x.kind }))}
                enteredAt={enteredAt}
                currentId={latest.stageId}
                days={daysSince(inStatusSince!)}
              />
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Tabs defaultValue="remarks">
        <TabsList>
          <TabsTrigger value="remarks">Remarks ({remarks.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({c.documents.length})</TabsTrigger>
          {showApplications && <TabsTrigger value="applications">Applications ({c.applications.length})</TabsTrigger>}
          <TabsTrigger value="timeline">Timeline ({timeline.length})</TabsTrigger>
        </TabsList>

        {showApplications && <TabsContent value="applications">
          <Card aria-labelledby="app-h">
            <CardHeader><CardTitle id="app-h">Applications</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Position</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Joining</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {c.applications.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.job.title}</TableCell>
                      <TableCell><StatusBadge name={a.stage.name} kind={a.stage.kind} /></TableCell>
                      <TableCell>{fmtDate(a.applyDate)}</TableCell>
                      <TableCell>{a.source?.name ?? "-"}</TableCell>
                      <TableCell>{a.rejectionReason?.name ?? "-"}</TableCell>
                      <TableCell>{a.joiningDate ? fmtDate(a.joiningDate) : "-"}</TableCell>
                    </TableRow>
                  ))}
                  {c.applications.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No applications yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>}

        <TabsContent value="documents">
          <Card aria-labelledby="doc-h">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle id="doc-h">Documents</CardTitle>
              {canWrite && <AddDocumentDialog candidateId={c.id} storageMode={mode} />}
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Added by</TableHead>
                    <TableHead>Added at</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {c.documents.map((d) => {
                    const Icon = d.mimeType === "application/pdf" ? FileText : d.mimeType.startsWith("image/") ? FileImage : FileType;
                    const tone = d.mimeType === "application/pdf" ? "text-red-600" : d.mimeType.startsWith("image/") ? "text-emerald-600" : "text-blue-600";
                    return (
                      <TableRow key={d.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Icon className={`size-5 shrink-0 ${tone}`} aria-hidden />
                            <span className="font-medium">{d.fileName}</span>
                          </div>
                        </TableCell>
                        <TableCell>{fmtSize(d.sizeBytes)}</TableCell>
                        <TableCell><Badge variant="outline">{DOC_LABEL[d.type]}</Badge></TableCell>
                        <TableCell>{d.addedBy.name}</TableCell>
                        <TableCell>{fmtDateTime(d.createdAt, tz)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <LinkButton variant="outline" size="sm" href={`/api/files/${d.id}?download=1`} prefetch={false} aria-label={`Download ${d.fileName}`}>
                              <Download /> Download
                            </LinkButton>
                            {canWrite && (
                              <ConfirmDelete
                                title={`Remove ${d.fileName}?`}
                                description="The file is deleted from this profile and from storage. This cannot be undone."
                                action={removeDocument}
                                fields={{ id: d.id }}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {c.documents.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No documents yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="remarks">
          <Card aria-labelledby="rem-h">
            <CardHeader><CardTitle id="rem-h">Remarks</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              {canWrite && (
                <div className="rounded-lg border p-4">
                  <RemarkForm candidateId={c.id} />
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Remark</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Added by</TableHead>
                    <TableHead>Added at</TableHead>
                    {isAdmin && <TableHead><span className="sr-only">Actions</span></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {remarks.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-md whitespace-pre-wrap break-words">
                        {r.body}
                      </TableCell>
                      <TableCell><Badge variant="outline">{r.type.charAt(0) + r.type.slice(1).toLowerCase()}</Badge></TableCell>
                      <TableCell>{r.author.name}</TableCell>
                      <TableCell>{fmtDateTime(r.createdAt, tz)}</TableCell>
                      {isAdmin && (
                        <TableCell>
                          <div className="flex justify-end">
                            <ConfirmDelete
                              title="Remove this remark?"
                              description="It is removed from the profile. The removal is kept in the audit log."
                              action={removeRemark}
                              fields={{ id: r.id }}
                            />
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {remarks.length === 0 && <TableRow><TableCell colSpan={isAdmin ? 5 : 4} className="text-muted-foreground">No remarks yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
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

        <aside className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Latest activity</CardTitle></CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {recent.map((e, i) => (
                  <li key={i} className="text-sm">
                    <p className="text-xs text-muted-foreground">{fmtDateTime(e.at, tz)}</p>
                    <p className="break-words">{e.text}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
          {hasPersonal && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Personal information</CardTitle></CardHeader>
              <CardContent>
                <dl>
                  {row("Phone", c.phone && <a className="text-primary hover:underline" href={`tel:${c.phone}`}>{c.phone}</a>)}
                  {row("Email", c.email && <a className="text-primary hover:underline" href={`mailto:${c.email}`}>{c.email}</a>)}
                  {row("Current employer", c.currentEmployer)}
                  {row("Expected salary", c.expectedSalary?.toString())}
                  {row("LinkedIn", link(c.linkedinUrl))}
                  {row("Portfolio", link(c.portfolioUrl))}
                  {row("Paper CV", c.paperLocation)}
                </dl>
              </CardContent>
            </Card>
          )}
          {hasEducation && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Education and experience</CardTitle></CardHeader>
              <CardContent>
                <dl>
                  {row("Education", c.education)}
                  {row("Years experience", years)}
                </dl>
              </CardContent>
            </Card>
          )}
          {!hasPersonal && !hasEducation && (
            <Card><CardContent className="text-sm text-muted-foreground">No contact details yet. Use Edit to add them.</CardContent></Card>
          )}
        </aside>
      </div>
    </div>
  );
}
