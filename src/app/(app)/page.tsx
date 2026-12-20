import Link from "next/link";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { PAGE_SIZE, parseListParams, queryCandidates, statusCounts, type ListParams, type SortKey } from "@/lib/candidate-list";
import { DatePicker, SelectField } from "@/components/fields";
import { AddCandidate } from "./candidates/new/AddCandidate";
import { LinkButton } from "@/components/LinkButton";
import { PageNav } from "@/components/PageNav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "-");

function qs(p: ListParams, over: Partial<Record<keyof ListParams, string | number>> = {}) {
  const m: Record<string, string | number> = { ...p, ...over };
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(m)) {
    if (v === "" || v === undefined) continue;
    if (k === "page" && Number(v) === 1) continue;
    out.set(k, String(v));
  }
  return out.toString();
}

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const p = parseListParams(await searchParams);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [{ rows, total }, counts, jobs, sources, tags, due] = await Promise.all([
    queryCandidates(user, p),
    statusCounts(user, p),
    db.job.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    can(user, "waiting.view")
      ? db.application.count({ where: { stage: { kind: "WAITING" }, reactivations: { none: {} }, followUpDate: { lte: today } } })
      : Promise.resolve(0),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const here = `/?${qs(p)}`;
  const sortLink = (key: SortKey, text: string) => {
    const active = p.sort === key;
    const dir = active && p.dir === "asc" ? "desc" : "asc";
    return (
      <Link className="hover:underline" href={`/?${qs(p, { sort: key, dir, page: 1 })}`} aria-sort={active ? (p.dir === "asc" ? "ascending" : "descending") : undefined}>
        {text}{active ? (p.dir === "asc" ? " ▲" : " ▼") : ""}
      </Link>
    );
  };
  const totalAll = counts.reduce((n, c) => n + c.n, 0);
  const opt = (rows: { id: string; name?: string; title?: string }[]) => [{ value: "", label: "All" }, ...rows.map((r) => ({ value: r.id, label: (r.name ?? r.title) as string }))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Candidates</h1>
        <div className="flex gap-2">
          {can(user, "candidate.export") && <Button variant="outline" nativeButton={false} render={<a href={`/api/candidates/export?${qs(p, { page: 1 })}`} />}>Export CSV</Button>}
          {can(user, "candidate.create") && <AddCandidate />}
        </div>
      </div>

      {due > 0 && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900">
          <AlertDescription className="text-inherit">
            <Link href="/waiting?due=1" className="block">
              <strong>{due}</strong> waiting-list candidate{due === 1 ? " is" : "s are"} due for follow-up. Open the list →
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <nav aria-label="Status" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[{ status: "", label: "All candidates", n: totalAll }, ...counts.map((c) => ({ status: c.status, label: c.status, n: c.n }))].map((c) => (
          <Link key={c.status || "all"} href={`/?${qs(p, { status: c.status, page: 1 })}`} aria-current={p.status === c.status ? "true" : undefined}>
            <Card className={`h-full bg-gradient-to-t from-primary/5 to-card shadow-xs transition-colors hover:border-primary/50 ${p.status === c.status ? "border-primary" : ""}`}>
              <CardHeader>
                <CardDescription>{c.label}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">{c.n}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </nav>

      <Card>
        <CardContent>
          <form method="get" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Filters">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="q">Search name, phone, email or CV text</Label>
              <Input id="q" name="q" defaultValue={p.q} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job">Position</Label>
              <SelectField id="job" name="job" options={opt(jobs)} defaultValue={p.job} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Source</Label>
              <SelectField id="source" name="source" options={opt(sources)} defaultValue={p.source} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tag">Tag</Label>
              <SelectField id="tag" name="tag" options={opt(tags)} defaultValue={p.tag} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="from">Applied from</Label>
              <DatePicker id="from" name="from" defaultValue={p.from} placeholder="Any date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to">Applied to</Label>
              <DatePicker id="to" name="to" defaultValue={p.to} placeholder="Any date" />
            </div>
            <input type="hidden" name="status" value={p.status} />
            <input type="hidden" name="sort" value={p.sort} />
            <input type="hidden" name="dir" value={p.dir} />
            <div className="flex items-end gap-2">
              <Button type="submit">Apply</Button>
              <LinkButton variant="outline" href="/">Clear</LinkButton>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="py-0" aria-label="Candidate list">
        <Table>
          <TableHeader>
            <TableRow>
              {([["name", "Name"], ["phone", "Phone"], ["position", "Position"], ["status", "Status"], ["source", "Source"], ["applyDate", "Applied"]] as [SortKey, string][]).map(([k, t]) => (
                <TableHead key={k} scope="col">{sortLink(k, t)}</TableHead>
              ))}
              <TableHead scope="col">Interview</TableHead>
              <TableHead scope="col">{sortLink("updated", "Updated")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <Link className="font-medium text-primary hover:underline" href={`/candidates/${r.id}?from=${encodeURIComponent(here)}`}>{r.name}</Link>
                  {r.doNotRehire && <Badge variant="destructive" className="ml-2">Do not rehire</Badge>}
                </TableCell>
                <TableCell>{r.phone ?? "-"}</TableCell>
                <TableCell>{r.position}</TableCell>
                <TableCell><Badge variant="secondary">{r.status}</Badge></TableCell>
                <TableCell>{r.source ?? "-"}</TableCell>
                <TableCell>{fmt(r.applyDate)}</TableCell>
                <TableCell>{fmt(r.interviewDate)}</TableCell>
                <TableCell>{fmt(r.lastUpdated)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={8} className="py-6 text-center text-muted-foreground">No candidates match.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">{total} candidates</span>
        <PageNav
          page={p.page}
          pages={pages}
          prevHref={p.page > 1 ? `/?${qs(p, { page: p.page - 1 })}` : null}
          nextHref={p.page < pages ? `/?${qs(p, { page: p.page + 1 })}` : null}
        />
      </div>
    </div>
  );
}
