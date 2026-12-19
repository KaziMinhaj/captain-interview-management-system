import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { SelectField } from "@/components/fields";
import { LinkButton } from "@/components/LinkButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function WaitingPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCan("candidate.write");
  const sp = await searchParams;
  const f = { job: one(sp.job), tag: one(sp.tag), source: one(sp.source), minYears: one(sp.minYears), maxSalary: one(sp.maxSalary), due: one(sp.due) === "1" };
  const today = new Date(new Date().toISOString().slice(0, 10));

  // Waiting applications that have not been reactivated yet (FR-WAI-2, FR-WAI-5).
  const candidateWhere: Prisma.CandidateWhereInput = {};
  if (f.tag) candidateWhere.tags = { some: { tagId: f.tag } };
  if (f.minYears && !Number.isNaN(Number(f.minYears))) candidateWhere.yearsExperience = { gte: Number(f.minYears) };
  if (f.maxSalary && !Number.isNaN(Number(f.maxSalary))) candidateWhere.expectedSalary = { lte: Number(f.maxSalary) };
  const where: Prisma.ApplicationWhereInput = {
    stage: { kind: "WAITING" },
    reactivations: { none: {} },
    candidate: candidateWhere,
    ...(f.job ? { jobId: f.job } : {}),
    ...(f.source ? { OR: [{ sourceId: f.source }, { sourceId: null, candidate: { sourceId: f.source } }] } : {}),
    ...(f.due ? { followUpDate: { lte: today } } : {}),
  };

  const [rows, jobs, sources, tags, dueCount] = await Promise.all([
    db.application.findMany({
      where,
      orderBy: [{ followUpDate: { sort: "asc", nulls: "last" } }, { waitingSince: "asc" }],
      take: 200,
      include: {
        job: true,
        candidate: {
          include: {
            tags: { include: { tag: true } },
            remarks: { where: { hidden: false }, orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    }),
    db.job.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    db.application.count({ where: { stage: { kind: "WAITING" }, reactivations: { none: {} }, followUpDate: { lte: today } } }),
  ]);

  const opt = (list: { id: string; name?: string; title?: string }[]) => [{ value: "", label: "All" }, ...list.map((r) => ({ value: r.id, label: (r.name ?? r.title) as string }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Waiting list</h1>
        <div className="flex gap-2">
          <LinkButton variant={f.due ? "outline" : "default"} href="/waiting">All waiting</LinkButton>
          <LinkButton variant={f.due ? "default" : "outline"} href="/waiting?due=1">Due for follow-up ({dueCount})</LinkButton>
        </div>
      </div>

      <Card>
        <CardContent>
          <form method="get" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Filters">
            {f.due && <input type="hidden" name="due" value="1" />}
            <div className="space-y-1.5">
              <Label htmlFor="job">Position</Label>
              <SelectField id="job" name="job" options={opt(jobs)} defaultValue={f.job} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tag">Skill tag</Label>
              <SelectField id="tag" name="tag" options={opt(tags)} defaultValue={f.tag} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minYears">Min. years experience</Label>
              <Input id="minYears" name="minYears" type="number" min={0} step="any" defaultValue={f.minYears} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maxSalary">Max. expected salary</Label>
              <Input id="maxSalary" name="maxSalary" type="number" min={0} step="any" defaultValue={f.maxSalary} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Source</Label>
              <SelectField id="source" name="source" options={opt(sources)} defaultValue={f.source} placeholder="All" />
            </div>
            <div className="flex items-end gap-2"><Button type="submit">Apply</Button><LinkButton variant="outline" href="/waiting">Clear</LinkButton></div>
          </form>
        </CardContent>
      </Card>

      <Card className="py-0" aria-label="Waiting candidates">
        <Table>
          <TableHeader>
            <TableRow>{["Name", "Waiting since", "Position", "Skills", "Last remark", "Last contacted", "Follow-up"].map((h) => <TableHead key={h} scope="col">{h}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => {
              const overdue = a.followUpDate && a.followUpDate <= today;
              return (
                <TableRow key={a.id} className="align-top">
                  <TableCell>
                    <Link className="font-medium text-primary hover:underline" href={`/candidates/${a.candidateId}?from=${encodeURIComponent("/waiting" + (f.due ? "?due=1" : ""))}`}>{a.candidate.name}</Link>
                    {a.candidate.doNotRehire && <Badge variant="destructive" className="ml-2">Do not rehire</Badge>}
                  </TableCell>
                  <TableCell>{fmtDate(a.waitingSince)}</TableCell>
                  <TableCell>{a.job.title}</TableCell>
                  <TableCell className="whitespace-normal">{a.candidate.tags.map((t) => t.tag.name).join(", ") || "-"}</TableCell>
                  <TableCell className="max-w-xs whitespace-normal text-muted-foreground"><span className="line-clamp-2">{a.candidate.remarks[0]?.body ?? "-"}</span></TableCell>
                  <TableCell>{fmtDate(a.lastContactedAt)}</TableCell>
                  <TableCell className={overdue ? "font-medium text-destructive" : ""}>{fmtDate(a.followUpDate)}{overdue ? " (due)" : ""}</TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-6 text-center text-muted-foreground">Nobody is on the waiting list with these filters.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
