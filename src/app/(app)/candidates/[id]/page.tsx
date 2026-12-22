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
import { AddDocumentDialog } from "./AddDocumentDialog";
import { ProfileMenu } from "./ProfileMenu";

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
  const na = <span className="text-muted-foreground">N/A</span>;
  const detail = (label: string, value: ReactNode, action?: ReactNode) => (
    <div className="grid grid-cols-[10rem_minmax(0,1fr)_auto] items-center gap-3 border-b py-3 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{value || na}</dd>
      <div>{action}</div>
    </div>
  );
  const info = (label: string, value: ReactNode) =>
    value ? (
      <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
        <dt className="shrink-0 text-muted-foreground">{label}</dt>
        <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
      </div>
    ) : null;
  const link = (url: string | null) => (url ? <a className="text-primary hover:underline" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a> : null);
  const enteredAt: Record<string, Date> = {};
  for (const sc of latest?.stageChanges ?? []) {
    if (!enteredAt[sc.toStageId] || sc.createdAt > enteredAt[sc.toStageId]) enteredAt[sc.toStageId] = sc.createdAt;
  }
  const inStatusSince = latest ? (enteredAt[latest.stageId] ?? latest.applyDate) : null;
  const years = c.yearsExperience?.toString();
  const showApplications = c.applications.length > 1;

  return (
    <div className="space-y-4">
      <LinkButton href={back} variant="link" size="sm" className="-ml-2">← Back to Candidates</LinkButton>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="gap-0 py-0">
          <div className="flex items-center justify-between gap-4 p-6">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar className="size-16"><AvatarFallback className="text-xl">{initials}</AvatarFallback></Avatar>
              <h1 className="min-w-0 truncate text-xl font-semibold">{c.name}</h1>
            </div>
            <ProfileMenu
              candidateId={c.id}
              cvId={cv?.id ?? null}
              canUploadCv={canWrite}
              storageMode={mode}
              status={statusApps.length > 0 ? { apps: statusApps, reasons } : null}
              edit={canWrite ? {
                sources: sources.map((x) => ({ value: x.id, label: x.name })),
                candidate: {
                  id: c.id, name: c.name, phone: c.phone ?? "", email: c.email ?? "", currentEmployer: c.currentEmployer ?? "",
                  yearsExperience: c.yearsExperience?.toString() ?? "", education: c.education ?? "", expectedSalary: c.expectedSalary?.toString() ?? "",
                  noticePeriod: c.noticePeriod ?? "", paperLocation: c.paperLocation ?? "", linkedinUrl: c.linkedinUrl ?? "",
                  portfolioUrl: c.portfolioUrl ?? "", sourceId: c.sourceId ?? "", doNotRehire: c.doNotRehire,
                },
              } : null}
            />
          </div>

          <Tabs defaultValue="profile" className="gap-0">
            <TabsList variant="line" className="w-full justify-start border-y px-6">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="remarks">Remarks ({remarks.length})</TabsTrigger>
              <TabsTrigger value="documents">Documents ({c.documents.length})</TabsTrigger>
              {showApplications && <TabsTrigger value="applications">Applications ({c.applications.length})</TabsTrigger>}
            </TabsList>

            <TabsContent value="profile" className="p-6">
              <dl>
                {detail("Email address", c.email && <a className="text-primary hover:underline" href={`mailto:${c.email}`}>{c.email}</a>)}
                {detail("Phone number", c.phone && <a className="text-primary hover:underline" href={`tel:${c.phone}`}>{c.phone}</a>)}
                {detail("Current employer", c.currentEmployer)}
                {detail("Education", c.education)}
                {detail("Years of experience", years)}
                {detail("Notice period", c.noticePeriod)}
                {detail("Expected salary", c.expectedSalary?.toString())}
                {detail("LinkedIn", link(c.linkedinUrl))}
                {detail("Portfolio", link(c.portfolioUrl))}
                {detail("Paper CV location", c.paperLocation)}
                {detail(
                  "CV / Resume",
                  cv && <>{cv.fileName} <span className="text-muted-foreground">({fmtSize(cv.sizeBytes)})</span></>,
                  cv && <LinkButton variant="outline" size="sm" href={`/api/files/${cv.id}?download=1`} prefetch={false}><Download /> Download</LinkButton>,
                )}
              </dl>
            </TabsContent>

            {showApplications && <TabsContent value="applications" className="p-6">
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
                </TableBody>
              </Table>
            </TabsContent>}

            <TabsContent value="documents" className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-medium">Documents</h2>
                {canWrite && <AddDocumentDialog candidateId={c.id} storageMode={mode} />}
              </div>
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
            </TabsContent>

            <TabsContent value="remarks" className="space-y-4 p-6">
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
                      <TableCell className="max-w-md whitespace-pre-wrap break-words">{r.body}</TableCell>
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
            </TabsContent>
          </Tabs>
        </Card>

        <aside className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Key information</CardTitle></CardHeader>
            <CardContent>
              <dl className="divide-y">
                {latest && info("Status", <StatusBadge name={latest.stage.name} kind={latest.stage.kind} />)}
                {latest && inStatusSince && info("In this status", `${daysSince(inStatusSince)} day${daysSince(inStatusSince) === 1 ? "" : "s"}`)}
                {latest && info("Position", latest.job.title)}
                {latest && info("Applied on", fmtDate(latest.applyDate))}
                {info("Applied via", latest?.source?.name ?? c.source?.name)}
                {info("Reason", latest?.rejectionReason?.name)}
                {info("Joining date", latest?.joiningDate ? fmtDate(latest.joiningDate) : null)}
                {c.doNotRehire && info("Do not rehire", <Badge variant="destructive">Yes</Badge>)}
                {!latest && info("Profile created", fmtDate(c.createdAt))}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Timeline ({timeline.length})</CardTitle></CardHeader>
            <CardContent>
              <ol className="max-h-[28rem] space-y-3 overflow-y-auto border-l pl-4">
                {timeline.map((e, i) => (
                  <li key={i} className="text-sm">
                    <p className="text-xs text-muted-foreground">{fmtDateTime(e.at, tz)}</p>
                    <p className="break-words">{e.text}</p>
                    {e.detail && <p className="whitespace-pre-wrap break-words text-muted-foreground">{e.detail}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
