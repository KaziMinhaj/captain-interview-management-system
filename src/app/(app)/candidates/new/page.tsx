import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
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
      <h1 className="text-xl font-semibold">Add candidate</h1>
      {saved && (
        <Alert role="status" className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <AlertDescription className="text-inherit">Saved {saved}. Add the next one below.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent>
          <IntakeForm
            sources={sources}
            jobs={jobs}
            reasons={reasons}
            stages={template.stages.map((s) => ({ name: s.name, kind: s.kind }))}
            today={new Date().toISOString().slice(0, 10)}
            storageMode={storageMode()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
