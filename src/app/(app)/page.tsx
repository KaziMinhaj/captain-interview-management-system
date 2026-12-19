import Link from "next/link";
import { db } from "@/lib/db";
import { can } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { PAGE_SIZE, parseListParams, queryCandidates, statusCounts, type ListParams, type SortKey } from "@/lib/candidate-list";
import { btn2Cls, btnCls, cardCls, inputCls, labelCls } from "@/components/ui";

const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "-");

function qs(p: ListParams, over: Partial<Record<keyof ListParams, string | number>> = {}) {
  const m: Record<string, string | number> = { ...p, ...over };
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(m)) {
    if (v === "" || v === undefined) continue;
    if (k === "page" && Number(v) === 1) continue;
    out.set(k, String(v));
  }
  return out.toString();
}

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const p = parseListParams(await searchParams);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [{ rows, total }, counts, jobs, sources, tags, due] = await Promise.all([
    queryCandidates(user, p),
    statusCounts(user, p),
    db.job.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.source.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    can(user, "candidate.write")
      ? db.application.count({ where: { stage: { kind: "WAITING" }, reactivations: { none: {} }, followUpDate: { lte: today } } })
      : Promise.resolve(0),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const here = `/?${qs(p)}`;
  const sortLink = (key: SortKey, text: string) => {
    const active = p.sort === key;
    const dir = active && p.dir === "asc" ? "desc" : "asc";
    return (
      <Link href={`/?${qs(p, { sort: key, dir, page: 1 })}`} aria-sort={active ? (p.dir === "asc" ? "ascending" : "descending") : undefined}>
        {text}{active ? (p.dir === "asc" ? " ▲" : " ▼") : ""}
      </Link>
    );
  };
  const totalAll = counts.reduce((n, c) => n + c.n, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-slate-900">Candidates</h1>
        <div className="flex gap-2">
          <a className={btn2Cls} href={`/api/candidates/export?${qs(p, { page: 1 })}`}>Export CSV</a>
          {can(user, "candidate.write") && <Link className={btnCls} href="/candidates/new">Add candidate</Link>}
        </div>
      </div>

      {due > 0 && (
        <Link href="/waiting?due=1" className="block rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{due}</strong> waiting-list candidate{due === 1 ? " is" : "s are"} due for follow-up. Open the list →
        </Link>
      )}

      <nav aria-label="Status" className="flex flex-wrap gap-2 text-sm">
        <Link className={p.status ? btn2Cls : btnCls} href={`/?${qs(p, { status: "", page: 1 })}`}>All ({totalAll})</Link>
        {counts.map((c) => (
          <Link key={c.status} className={p.status === c.status ? btnCls : btn2Cls} href={`/?${qs(p, { status: c.status, page: 1 })}`}>
            {c.status} ({c.n})
          </Link>
        ))}
      </nav>

      <form method="get" className={`${cardCls} grid gap-3 sm:grid-cols-3 lg:grid-cols-6`} aria-label="Filters">
        <div className="lg:col-span-2">
          <label htmlFor="q" className={labelCls}>Search name, phone, email or CV text</label>
          <input id="q" name="q" defaultValue={p.q} className={inputCls} />
        </div>
        <div>
          <label htmlFor="job" className={labelCls}>Position</label>
          <select id="job" name="job" defaultValue={p.job} className={inputCls}>
            <option value="">All</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="source" className={labelCls}>Source</label>
          <select id="source" name="source" defaultValue={p.source} className={inputCls}>
            <option value="">All</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tag" className={labelCls}>Tag</label>
          <select id="tag" name="tag" defaultValue={p.tag} className={inputCls}>
            <option value="">All</option>{tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="from" className={labelCls}>Applied from</label>
          <input id="from" name="from" type="date" defaultValue={p.from} className={inputCls} />
        </div>
        <div>
          <label htmlFor="to" className={labelCls}>Applied to</label>
          <input id="to" name="to" type="date" defaultValue={p.to} className={inputCls} />
        </div>
        <input type="hidden" name="status" value={p.status} />
        <input type="hidden" name="sort" value={p.sort} />
        <input type="hidden" name="dir" value={p.dir} />
        <div className="flex items-end gap-2">
          <button className={btnCls}>Apply</button>
          <Link className={btn2Cls} href="/">Clear</Link>
        </div>
      </form>

      <section className={`${cardCls} overflow-x-auto p-0`} aria-label="Candidate list">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {([["name", "Name"], ["phone", "Phone"], ["position", "Position"], ["status", "Status"], ["source", "Source"], ["applyDate", "Applied"]] as [SortKey, string][]).map(([k, t]) => (
                <th key={k} scope="col" className="px-3 py-2 font-medium">{sortLink(k, t)}</th>
              ))}
              <th scope="col" className="px-3 py-2 font-medium">Interview</th>
              <th scope="col" className="px-3 py-2 font-medium">{sortLink("updated", "Updated")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-2">
                  <Link className="font-medium text-indigo-700 hover:underline" href={`/candidates/${r.id}?from=${encodeURIComponent(here)}`}>{r.name}</Link>
                  {r.doNotRehire && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800">Do not rehire</span>}
                </td>
                <td className="px-3 py-2">{r.phone ?? "-"}</td>
                <td className="px-3 py-2">{r.position}</td>
                <td className="px-3 py-2">{r.status}</td>
                <td className="px-3 py-2">{r.source ?? "-"}</td>
                <td className="px-3 py-2">{fmt(r.applyDate)}</td>
                <td className="px-3 py-2">{fmt(r.interviewDate)}</td>
                <td className="px-3 py-2">{fmt(r.lastUpdated)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-500">No candidates match.</td></tr>}
          </tbody>
        </table>
      </section>

      <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
        {p.page > 1 && <Link className={btn2Cls} href={`/?${qs(p, { page: p.page - 1 })}`}>Previous</Link>}
        <span>{total} candidates, page {p.page} of {pages}</span>
        {p.page < pages && <Link className={btn2Cls} href={`/?${qs(p, { page: p.page + 1 })}`}>Next</Link>}
      </nav>
    </div>
  );
}
