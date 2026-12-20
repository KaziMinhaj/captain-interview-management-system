import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { defaultTemplate } from "@/lib/candidates";
import { storageMode } from "@/lib/storage";
import { IntakeForm } from "./IntakeForm";

export default async function NewCandidatePage() {
  await requireCan("candidate.create");
  const [sources, jobs, reasons, template] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    defaultTemplate(),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-semibold">Add candidate</h1>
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
