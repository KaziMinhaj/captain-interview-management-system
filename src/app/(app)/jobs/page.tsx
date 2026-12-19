import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { btn2Cls, btnCls, cardCls, inputCls, labelCls } from "@/components/ui";
import { createJob, setJobStatus } from "./actions";

const STATUSES = ["DRAFT", "OPEN", "ON_HOLD", "CLOSED"] as const;
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ");

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireCan("job.write");
  const status = (await searchParams).status;
  const [jobs, managers] = await Promise.all([
    db.job.findMany({
      where: STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {},
      orderBy: [{ status: "asc" }, { title: "asc" }],
      include: { hiringManager: true, _count: { select: { applications: true } } },
    }),
    db.user.findMany({ where: { role: { in: ["HIRING_MANAGER", "ADMIN", "RECRUITER"] }, status: "ACTIVE" }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Positions</h1>
      <section className={cardCls} aria-labelledby="new-job">
        <h2 id="new-job" className="mb-3 font-medium">Add a position</h2>
        <form action={createJob} className="grid gap-3 sm:grid-cols-3">
          <div><label htmlFor="j-title" className={labelCls}>Title</label><input id="j-title" name="title" required className={inputCls} /></div>
          <div><label htmlFor="j-dept" className={labelCls}>Department</label><input id="j-dept" name="department" className={inputCls} /></div>
          <div><label htmlFor="j-loc" className={labelCls}>Location</label><input id="j-loc" name="location" className={inputCls} /></div>
          <div>
            <label htmlFor="j-type" className={labelCls}>Employment type</label>
            <select id="j-type" name="employmentType" className={inputCls}>
              <option value="FULL_TIME">Full time</option><option value="PART_TIME">Part time</option>
              <option value="CONTRACT">Contract</option><option value="INTERNSHIP">Internship</option>
            </select>
          </div>
          <div><label htmlFor="j-open" className={labelCls}>Openings</label><input id="j-open" name="openings" type="number" min={1} defaultValue={1} className={inputCls} /></div>
          <div>
            <label htmlFor="j-status" className={labelCls}>Status</label>
            <select id="j-status" name="status" defaultValue="OPEN" className={inputCls}>
              {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="j-hm" className={labelCls}>Hiring manager</label>
            <select id="j-hm" name="hiringManagerId" className={inputCls}>
              <option value="">None</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="flex items-end"><button className={btnCls}>Add position</button></div>
        </form>
      </section>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2 text-sm">
        <a className={btn2Cls} href="/jobs">All</a>
        {STATUSES.map((s) => <a key={s} className={btn2Cls} href={`/jobs?status=${s}`}>{label(s)}</a>)}
      </nav>
      <section className={`${cardCls} overflow-x-auto`} aria-label="Positions">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500"><tr><th className="pb-2">Title</th><th>Department</th><th>Hiring manager</th><th>Applications</th><th>Status</th></tr></thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-t border-slate-100">
                <td className="py-2 pr-2">{j.title}</td>
                <td className="pr-2">{j.department ?? "-"}</td>
                <td className="pr-2">{j.hiringManager?.name ?? "-"}</td>
                <td className="pr-2">{j._count.applications}</td>
                <td>
                  <form action={setJobStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={j.id} />
                    <select name="status" defaultValue={j.status} aria-label={`Status of ${j.title}`} className="rounded-md border border-slate-300 px-2 py-1 text-sm">
                      {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                    </select>
                    <button className={btn2Cls}>Save</button>
                  </form>
                </td>
              </tr>
            ))}
            {jobs.length === 0 && <tr><td colSpan={5} className="py-3 text-slate-500">No positions yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
