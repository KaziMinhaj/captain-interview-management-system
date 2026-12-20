import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { can } from "@/lib/authz";
import { getSession } from "@/lib/session";
import { parseListParams, queryCandidates } from "@/lib/candidate-list";

const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Stop spreadsheet formula injection from names or remarks starting with = + - @
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

/** Exports the current list view as CSV (FR-LST-8). Exports are audited (FR-ADM-4). */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.user.mustChangePassword) return new NextResponse("Unauthorized", { status: 401 });
  if (!can(session.user, "candidate.export")) return new NextResponse("Forbidden", { status: 403 });
  const params = parseListParams(Object.fromEntries(new URL(request.url).searchParams));
  const { rows } = await queryCandidates(session.user, params, { all: true });

  const header = ["Name", "Phone", "Email", "Position", "Status", "Source", "Apply date", "Last updated"];
  const lines = [header.map(cell).join(",")].concat(
    rows.map((r) => [r.name, r.phone, r.email, r.position, r.status, r.source, r.applyDate, r.lastUpdated].map(cell).join(",")),
  );
  await audit({ actorId: session.user.id, action: "export.candidates", meta: { rows: rows.length } });
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="candidates-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
