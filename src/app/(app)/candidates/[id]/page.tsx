import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Download, FileImage, FileText, FileType } from "lucide-react";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { canViewCandidate } from "@/lib/access";
import { requireUser } from "@/lib/session";
import { fmtDate, fmtDateTime, fmtSize, safeBack } from "@/lib/format";
import { storageMode } from "@/lib/storage";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { LinkButton } from "@/components/LinkButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { removeDocument, removeRemark, setRemarkHidden } from "./actions";
import { AddRemarkDialog } from "./AddRemarkDialog";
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
  const row = (label: string, value: ReactNode) => (
    <div className="flex items-start justify-between gap-3 border-b py-2 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right">{value || "-"}</dd>
    </div>
  );
  const link = (url: string | null) => (url ? <a className="text-primary hover:underline" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a> : null);

  return (
    <div className="space-y-4">
      <LinkButton href={back} variant="link" size="sm" className="-ml-2">← Back to Candidates</LinkButton>

      <Card>
        <CardContent className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-3 text-center">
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
            <div className="grid w-full gap-2">
              {cv && <LinkButton href={`/api/files/${cv.id}?download=1`} prefetch={false} className="w-full">Download latest CV</LinkButton>}
              {statusApps.length > 0 && (
                <UpdateStatusDialog candidateId={c.id} apps={statusApps} reasons={reasons} />
              )}
            </div>
          </div>

          <div className="lg:border-l lg:pl-6">
            <h2 className="mb-2 text-sm font-semibold">Contact and profile</h2>
            <dl className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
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
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="applications">
        <TabsList>
          <TabsTrigger value="applications">Applications ({c.applications.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({c.documents.length})</TabsTrigger>
          <TabsTrigger value="remarks">Remarks ({remarks.length})</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>

        <TabsContent value="applications">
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
        </TabsContent>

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
                            {d.id === cv?.id && <StatusBadge name="Latest CV" kind="HIRED" />}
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
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle id="rem-h">Remarks</CardTitle>
              {canWrite && <AddRemarkDialog candidateId={c.id} />}
            </CardHeader>
            <CardContent>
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
                    <TableRow key={r.id} className={r.hidden ? "text-muted-foreground" : ""}>
                      <TableCell className="max-w-md whitespace-pre-wrap break-words">
                        {r.body}
                        {r.hidden && <Badge variant="outline" className="ml-2">Removed</Badge>}
                      </TableCell>
                      <TableCell><Badge variant="outline">{r.type.charAt(0) + r.type.slice(1).toLowerCase()}</Badge></TableCell>
                      <TableCell>{r.author.name}</TableCell>
                      <TableCell>{fmtDateTime(r.createdAt, tz)}</TableCell>
                      {isAdmin && (
                        <TableCell>
                          <div className="flex justify-end">
                            {r.hidden ? (
                              <form action={setRemarkHidden}>
                                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="hidden" value="false" />
                                <Button type="submit" variant="outline" size="sm">Restore</Button>
                              </form>
                            ) : (
                              <ConfirmDelete
                                title="Remove this remark?"
                                description="It disappears from the profile for everyone except admins, who can restore it. The change is kept in the audit log."
                                action={removeRemark}
                                fields={{ id: r.id }}
                              />
                            )}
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
    </div>
  );
}
