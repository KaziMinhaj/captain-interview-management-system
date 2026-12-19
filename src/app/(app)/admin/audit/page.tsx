import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { PageNav } from "@/components/PageNav";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireCan("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { actor: { select: { name: true, email: true } } },
    }),
    db.auditLog.count(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Audit log</h1>
      <Card aria-label="Audit entries">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>When (UTC)</TableHead><TableHead>Who</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Details</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="whitespace-nowrap">{r.createdAt.toISOString().slice(0, 19).replace("T", " ")}</TableCell>
                  <TableCell>{r.actor?.name ?? "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{r.action}</TableCell>
                  <TableCell>{r.targetType ? `${r.targetType} ${r.targetId ?? ""}` : "-"}</TableCell>
                  <TableCell className="font-mono text-xs whitespace-normal text-muted-foreground">{r.meta ? JSON.stringify(r.meta) : ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PageNav
        page={page}
        pages={pages}
        prevHref={page > 1 ? `/admin/audit?page=${page - 1}` : null}
        nextHref={page < pages ? `/admin/audit?page=${page + 1}` : null}
        prevText="Newer"
        nextText="Older"
      />
    </div>
  );
}
