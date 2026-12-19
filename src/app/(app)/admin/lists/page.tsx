import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { btn2Cls, btnCls, cardCls, inputCls } from "@/components/ui";
import { addItem, deleteTag, toggleItem } from "./actions";

function AddForm({ kind, label }: { kind: string; label: string }) {
  return (
    <form action={addItem} className="mb-3 flex gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input name="name" required maxLength={80} aria-label={`New ${label}`} placeholder={`New ${label}`} className={inputCls} />
      <button className={btnCls}>Add</button>
    </form>
  );
}

export default async function ListsPage() {
  await requireCan("templates.configure");
  const [sources, reasons, tags] = await Promise.all([
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.rejectionReason.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
  ]);

  const toggleList = (kind: "source" | "reason", items: { id: string; name: string; active: boolean }[]) => (
    <ul className="divide-y divide-slate-100">
      {items.map((i) => (
        <li key={i.id} className="flex items-center justify-between py-2 text-sm">
          <span className={i.active ? "" : "text-slate-400 line-through"}>{i.name}</span>
          <form action={toggleItem}>
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={i.id} />
            <input type="hidden" name="active" value={String(!i.active)} />
            <button className={btn2Cls}>{i.active ? "Disable" : "Enable"}</button>
          </form>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Lists</h1>
      <div className="grid gap-6 md:grid-cols-3">
        <section className={cardCls} aria-labelledby="src-h">
          <h2 id="src-h" className="mb-3 font-medium">Candidate sources</h2>
          <AddForm kind="source" label="source" />
          {toggleList("source", sources)}
        </section>
        <section className={cardCls} aria-labelledby="rr-h">
          <h2 id="rr-h" className="mb-3 font-medium">Rejection reasons</h2>
          <AddForm kind="reason" label="reason" />
          {toggleList("reason", reasons)}
        </section>
        <section className={cardCls} aria-labelledby="tag-h">
          <h2 id="tag-h" className="mb-3 font-medium">Tags</h2>
          <AddForm kind="tag" label="tag" />
          <ul className="divide-y divide-slate-100">
            {tags.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2 text-sm">
                <span>{t.name}</span>
                <form action={deleteTag}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className={btn2Cls}>Delete</button>
                </form>
              </li>
            ))}
            {tags.length === 0 && <li className="py-2 text-sm text-slate-500">No tags yet.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
