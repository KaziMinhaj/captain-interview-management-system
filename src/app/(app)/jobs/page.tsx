import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { SelectField } from "@/components/fields";
import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createJob, setJobStatus } from "./actions";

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
  await requireCan("job.write");
  const status = (await searchParams).status;
  const [jobs, managers] = await Promise.all([
    db.job.findMany({
      where: STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {},
      orderBy: [{ status: "asc" }, { title: "asc" }],
      include: { hiringManager: true, _count: { select: { applications: true } } },
    }),
    db.user.findMany({ where: { role: { in: ["HIRING_MANAGER", "ADMIN", "RECRUITER"] }, status: "ACTIVE" }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Positions</h1>
      <Card aria-labelledby="new-job">
        <CardHeader><CardTitle id="new-job">Add a position</CardTitle></CardHeader>
        <CardContent>
          <form action={createJob} className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="j-title">Title</Label><Input id="j-title" name="title" required /></div>
            <div className="space-y-1.5"><Label htmlFor="j-dept">Department</Label><Input id="j-dept" name="department" /></div>
            <div className="space-y-1.5"><Label htmlFor="j-loc">Location</Label><Input id="j-loc" name="location" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="j-type">Employment type</Label>
              <SelectField id="j-type" name="employmentType" defaultValue="FULL_TIME" options={typeOptions} />
            </div>
            <div className="space-y-1.5"><Label htmlFor="j-open">Openings</Label><Input id="j-open" name="openings" type="number" min={1} defaultValue={1} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="j-status">Status</Label>
              <SelectField id="j-status" name="status" defaultValue="OPEN" options={statusOptions} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="j-hm">Hiring manager</Label>
              <SelectField id="j-hm" name="hiringManagerId" placeholder="None" options={[{ value: "", label: "None" }, ...managers.map((m) => ({ value: m.id, label: m.name }))]} />
            </div>
            <div className="flex items-end"><Button type="submit">Add position</Button></div>
          </form>
        </CardContent>
      </Card>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <LinkButton variant="outline" size="sm" href="/jobs">All</LinkButton>
        {STATUSES.map((s) => <LinkButton key={s} variant="outline" size="sm" href={`/jobs?status=${s}`}>{label(s)}</LinkButton>)}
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
                    <form action={setJobStatus} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={j.id} />
                      <SelectField name="status" defaultValue={j.status} options={statusOptions} aria-label={`Status of ${j.title}`} className="w-36" />
                      <Button type="submit" variant="outline" size="sm">Save</Button>
                    </form>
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
