import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { addItem, deleteTag, removeItem, toggleItem } from "./actions";

function AddForm({ kind, label }: { kind: string; label: string }) {
  return (
    <form action={addItem} className="mb-3 flex gap-2">
      <input type="hidden" name="kind" value={kind} />
      <Input name="name" required maxLength={80} aria-label={`New ${label}`} placeholder={`New ${label}`} />
      <Button type="submit">Add</Button>
    </form>
  );
}

export default async function ListsPage() {
  await requireCan("lists.manage");
  const [sources, reasons, tags] = await Promise.all([
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.rejectionReason.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
  ]);

  const toggleList = (kind: "source" | "reason", items: { id: string; name: string; active: boolean }[]) => (
    <ul>
      {items.map((i, idx) => (
        <li key={i.id}>
          {idx > 0 && <Separator />}
          <div className="flex items-center justify-between py-2 text-sm">
            <span className={i.active ? "" : "text-muted-foreground line-through"}>{i.name}</span>
            <div className="flex items-center gap-2">
              <form action={toggleItem}>
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="active" value={String(!i.active)} />
                <Button type="submit" variant="outline" size="sm">{i.active ? "Disable" : "Enable"}</Button>
              </form>
              <ConfirmDelete
                title={`Remove "${i.name}"?`}
                description="This cannot be undone. Items already used by candidates cannot be removed; disable them instead."
                action={removeItem}
                fields={{ kind, id: i.id }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Lists</h1>
      <div className="grid gap-6 md:grid-cols-3">
        <Card aria-labelledby="src-h">
          <CardHeader><CardTitle id="src-h">Candidate sources</CardTitle></CardHeader>
          <CardContent><AddForm kind="source" label="source" />{toggleList("source", sources)}</CardContent>
        </Card>
        <Card aria-labelledby="rr-h">
          <CardHeader><CardTitle id="rr-h">Rejection reasons</CardTitle></CardHeader>
          <CardContent><AddForm kind="reason" label="reason" />{toggleList("reason", reasons)}</CardContent>
        </Card>
        <Card aria-labelledby="tag-h">
          <CardHeader><CardTitle id="tag-h">Tags</CardTitle></CardHeader>
          <CardContent>
            <AddForm kind="tag" label="tag" />
            <ul>
              {tags.map((t, idx) => (
                <li key={t.id}>
                  {idx > 0 && <Separator />}
                  <div className="flex items-center justify-between py-2 text-sm">
                    <span>{t.name}</span>
                    <form action={deleteTag}>
                      <input type="hidden" name="id" value={t.id} />
                      <Button type="submit" variant="destructive" size="sm">Delete</Button>
                    </form>
                  </div>
                </li>
              ))}
              {tags.length === 0 && <li className="py-2 text-sm text-muted-foreground">No tags yet.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
