import Link from "next/link";
import { db } from "@/lib/db";
import { requireCan } from "@/lib/session";
import { btn2Cls, cardCls } from "@/components/ui";

const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireCan("audit.view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { actor: { select: { name: true, email: true } } },
    }),
    db.auditLog.count(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Audit log</h1>
      <section className={`${cardCls} overflow-x-auto`} aria-label="Audit entries">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr><th className="pb-2">When (UTC)</th><th>Who</th><th>Action</th><th>Target</th><th>Details</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap py-2 pr-2">{r.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                <td className="pr-2">{r.actor?.name ?? "-"}</td>
                <td className="pr-2 font-mono text-xs">{r.action}</td>
                <td className="pr-2">{r.targetType ? `${r.targetType} ${r.targetId ?? ""}` : "-"}</td>
                <td className="font-mono text-xs text-slate-600">{r.meta ? JSON.stringify(r.meta) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
        {page > 1 && <Link className={btn2Cls} href={`/admin/audit?page=${page - 1}`}>Newer</Link>}
        <span>Page {page} of {pages}</span>
        {page < pages && <Link className={btn2Cls} href={`/admin/audit?page=${page + 1}`}>Older</Link>}
      </nav>
    </div>
  );
}
