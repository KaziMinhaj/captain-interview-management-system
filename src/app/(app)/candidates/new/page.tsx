import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { cardCls } from "@/components/ui";
import { defaultTemplate } from "@/lib/candidates";
import { storageMode } from "@/lib/storage";
import { IntakeForm } from "./IntakeForm";

export default async function NewCandidatePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireCan("candidate.write");
  const saved = (await searchParams).saved;
  const [sources, jobs, reasons, template] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    defaultTemplate(),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Add candidate</h1>
      {saved && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Saved {saved}. Add the next one below.</p>}
      <section className={cardCls}>
        <IntakeForm
          sources={sources}
          jobs={jobs}
          reasons={reasons}
          stages={template.stages.map((s) => ({ name: s.name, kind: s.kind }))}
          today={new Date().toISOString().slice(0, 10)}
          storageMode={storageMode()}
        />
      </section>
    </div>
  );
}
