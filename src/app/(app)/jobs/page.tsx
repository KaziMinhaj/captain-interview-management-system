import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { requireCan } from "@/lib/session";
import { SelectField } from "@/components/fields";
import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setJobStatus } from "./actions";
import { AddJobDialog } from "./AddJobDialog";

const STATUSES = ["DRAFT", "OPEN", "ON_HOLD", "CLOSED"] as const;
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ");
const statusOptions = STATUSES.map((s) => ({ value: s, label: label(s) }));
const typeOptions = [
  { value: "FULL_TIME", label: "Full time" },
  { value: "PART_TIME", label: "Part time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERNSHIP", label: "Internship" },
];

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireCan("job.view");
  const status = (await searchParams).status;
  const [jobs, managers] = await Promise.all([
    db.job.findMany({
      where: STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {},
      orderBy: [{ status: "asc" }, { title: "asc" }],
      include: { hiringManager: true, _count: { select: { applications: true } } },
    }),
    db.user.findMany({ where: { status: "ACTIVE", role: { permissions: { some: { permission: "job.edit" } } } }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Positions</h1>
        {can(user, "job.create") && <AddJobDialog managers={managers.map((m) => ({ value: m.id, label: m.name }))} statusOptions={statusOptions} typeOptions={typeOptions} />}
      </div>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <LinkButton variant={status ? "outline" : "default"} size="sm" href="/jobs">All</LinkButton>
        {STATUSES.map((s) => <LinkButton key={s} variant={status === s ? "default" : "outline"} size="sm" href={`/jobs?status=${s}`}>{label(s)}</LinkButton>)}
      </nav>
      <Card aria-label="Positions">
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Department</TableHead><TableHead>Hiring manager</TableHead><TableHead>Applications</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {jobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell>{j.title}</TableCell>
                  <TableCell>{j.department ?? "-"}</TableCell>
                  <TableCell>{j.hiringManager?.name ?? "-"}</TableCell>
                  <TableCell>{j._count.applications}</TableCell>
                  <TableCell>
                    {can(user, "job.edit", { ownsJob: j.hiringManagerId === user.id }) ? (
                    <form action={setJobStatus} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={j.id} />
                      <SelectField name="status" defaultValue={j.status} options={statusOptions} aria-label={`Status of ${j.title}`} className="w-36" />
                      <Button type="submit" variant="outline" size="sm">Save</Button>
                    </form>
                    ) : (
                      <span>{label(j.status)}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {jobs.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">No positions yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
