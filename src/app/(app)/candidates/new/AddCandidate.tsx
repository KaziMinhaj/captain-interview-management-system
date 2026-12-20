import { db } from "@/lib/db";
import { defaultTemplate } from "@/lib/candidates";
import { storageMode } from "@/lib/storage";
import { AddCandidateDialog } from "./AddCandidateDialog";

export async function AddCandidate() {
  const [sources, jobs, reasons, template] = await Promise.all([
    db.source.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.rejectionReason.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    defaultTemplate(),
  ]);
  return (
    <AddCandidateDialog
      sources={sources}
      jobs={jobs}
      reasons={reasons}
      stages={template.stages.map((s) => ({ name: s.name, kind: s.kind }))}
      today={new Date().toISOString().slice(0, 10)}
      storageMode={storageMode()}
    />
  );
}
