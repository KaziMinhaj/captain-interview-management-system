import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { btn2Cls, btnCls, cardCls, inputCls, labelCls } from "@/components/ui";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function WaitingPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCan("candidate.write");
  const sp = await searchParams;
  const f = { job: one(sp.job), tag: one(sp.tag), source: one(sp.source), minYears: one(sp.minYears), maxSalary: one(sp.maxSalary), due: one(sp.due) === "1" };
  const today = new Date(new Date().toISOString().slice(0, 10));

  // Waiting applications that have not been reactivated yet (FR-WAI-2, FR-WAI-5).
  const candidateWhere: Prisma.CandidateWhereInput = {};
  if (f.tag) candidateWhere.tags = { some: { tagId: f.tag } };
  if (f.minYears && !Number.isNaN(Number(f.minYears))) candidateWhere.yearsExperience = { gte: Number(f.minYears) };
  if (f.maxSalary && !Number.isNaN(Number(f.maxSalary))) candidateWhere.expectedSalary = { lte: Number(f.maxSalary) };
  const where: Prisma.ApplicationWhereInput = {
    stage: { kind: "WAITING" },
    reactivations: { none: {} },
    candidate: candidateWhere,
    ...(f.job ? { jobId: f.job } : {}),
    ...(f.source ? { OR: [{ sourceId: f.source }, { sourceId: null, candidate: { sourceId: f.source } }] } : {}),
    ...(f.due ? { followUpDate: { lte: today } } : {}),
  };

  const [rows, jobs, sources, tags, dueCount] = await Promise.all([
    db.application.findMany({
      where,
      orderBy: [{ followUpDate: { sort: "asc", nulls: "last" } }, { waitingSince: "asc" }],
      take: 200,
      include: {
        job: true,
        candidate: {
          include: {
            tags: { include: { tag: true } },
            remarks: { where: { hidden: false }, orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    }),
    db.job.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    db.application.count({ where: { stage: { kind: "WAITING" }, reactivations: { none: {} }, followUpDate: { lte: today } } }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-slate-900">Waiting list</h1>
        <div className="flex gap-2">
          <Link className={f.due ? btn2Cls : btnCls} href="/waiting">All waiting</Link>
          <Link className={f.due ? btnCls : btn2Cls} href="/waiting?due=1">Due for follow-up ({dueCount})</Link>
        </div>
      </div>

      <form method="get" className={`${cardCls} grid gap-3 sm:grid-cols-3 lg:grid-cols-6`} aria-label="Filters">
        {f.due && <input type="hidden" name="due" value="1" />}
        <div>
          <label htmlFor="job" className={labelCls}>Position</label>
          <select id="job" name="job" defaultValue={f.job} className={inputCls}><option value="">All</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select>
        </div>
        <div>
          <label htmlFor="tag" className={labelCls}>Skill tag</label>
          <select id="tag" name="tag" defaultValue={f.tag} className={inputCls}><option value="">All</option>{tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </div>
        <div>
          <label htmlFor="minYears" className={labelCls}>Min. years experience</label>
          <input id="minYears" name="minYears" type="number" min={0} step="any" defaultValue={f.minYears} className={inputCls} />
        </div>
        <div>
          <label htmlFor="maxSalary" className={labelCls}>Max. expected salary</label>
          <input id="maxSalary" name="maxSalary" type="number" min={0} step="any" defaultValue={f.maxSalary} className={inputCls} />
        </div>
        <div>
          <label htmlFor="source" className={labelCls}>Source</label>
          <select id="source" name="source" defaultValue={f.source} className={inputCls}><option value="">All</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </div>
        <div className="flex items-end gap-2"><button className={btnCls}>Apply</button><Link className={btn2Cls} href="/waiting">Clear</Link></div>
      </form>

      <section className={`${cardCls} overflow-x-auto p-0`} aria-label="Waiting candidates">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>{["Name", "Waiting since", "Position", "Skills", "Last remark", "Last contacted", "Follow-up"].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const overdue = a.followUpDate && a.followUpDate <= today;
              return (
                <tr key={a.id} className="border-t border-slate-100 align-top hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <Link className="font-medium text-indigo-700 hover:underline" href={`/candidates/${a.candidateId}?from=${encodeURIComponent("/waiting" + (f.due ? "?due=1" : ""))}`}>{a.candidate.name}</Link>
                    {a.candidate.doNotRehire && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800">Do not rehire</span>}
                  </td>
                  <td className="px-3 py-2">{fmtDate(a.waitingSince)}</td>
                  <td className="px-3 py-2">{a.job.title}</td>
                  <td className="px-3 py-2">{a.candidate.tags.map((t) => t.tag.name).join(", ") || "-"}</td>
                  <td className="max-w-xs px-3 py-2 text-slate-600"><span className="line-clamp-2">{a.candidate.remarks[0]?.body ?? "-"}</span></td>
                  <td className="px-3 py-2">{fmtDate(a.lastContactedAt)}</td>
                  <td className={`px-3 py-2 ${overdue ? "font-medium text-red-700" : ""}`}>{fmtDate(a.followUpDate)}{overdue ? " (due)" : ""}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-500">Nobody is on the waiting list with these filters.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
