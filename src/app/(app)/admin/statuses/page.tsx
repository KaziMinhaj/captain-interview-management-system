import { ArrowDown, ArrowUp } from "lucide-react";
import { db } from "@/lib/db";
import { defaultTemplate } from "@/lib/candidates";
import { requireCan } from "@/lib/session";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KIND_LABEL, type StatusKind } from "@/lib/statuses";
import { moveStatus, removeStatus } from "./actions";
import { StatusDialog } from "./StatusDialog";

export default async function StatusesPage() {
  await requireCan("lists.manage");
  const t = await defaultTemplate();
  const stages = await db.stage.findMany({
    where: { templateId: t.id },
    orderBy: { order: "asc" },
    include: { _count: { select: { applications: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Statuses</h1>
          <p className="text-sm text-muted-foreground">The statuses you can give a candidate. New candidates start on the first one.</p>
        </div>
        <StatusDialog />
      </div>
      <Card aria-label="All statuses">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead>Behaviour</TableHead>
                <TableHead>Candidates</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stages.map((s, i) => (
                <TableRow key={s.id}>
                  <TableCell><StatusBadge name={s.name} kind={s.kind} /></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{KIND_LABEL[s.kind as StatusKind]}</TableCell>
                  <TableCell>{s._count.applications}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      {(["up", "down"] as const).map((dir) => (
                        <form key={dir} action={moveStatus}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="dir" value={dir} />
                          <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Move ${s.name} ${dir}`} disabled={dir === "up" ? i === 0 : i === stages.length - 1}>
                            {dir === "up" ? <ArrowUp /> : <ArrowDown />}
                          </Button>
                        </form>
                      ))}
                      <StatusDialog status={{ id: s.id, name: s.name, kind: s.kind as StatusKind }} />
                      <ConfirmDelete
                        title={`Remove "${s.name}"?`}
                        description="This cannot be undone. A status that candidates already use cannot be removed; rename it instead."
                        action={removeStatus}
                        fields={{ id: s.id }}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
