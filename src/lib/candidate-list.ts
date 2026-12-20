import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/authz";

import { PAGE_SIZE, SORTS, parseListParams, type ListParams, type SortKey } from "@/lib/list-params";
export { PAGE_SIZE, parseListParams };
export type { ListParams, SortKey };

export type CandidateRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  doNotRehire: boolean;
  position: string;
  status: string;
  kind: string;
  source: string | null;
  applyDate: Date;
  interviewDate: Date | null;
  lastUpdated: Date;
};

/** Which applications this user may see. ALL scope: everything. OWN scope: jobs the user manages (interview assignments arrive in Phase 2). */
function visibility(user: Actor): Prisma.Sql {
  const scope = user.permissions["candidate.view"];
  if (scope === "ALL") return Prisma.sql`TRUE`;
  if (scope === "OWN") return Prisma.sql`j."hiringManagerId" = ${user.id}`;
  return Prisma.sql`FALSE`;
}

function filters(p: ListParams, omitStatus: boolean): Prisma.Sql {
  const c: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (p.q) {
    const like = `%${p.q.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`;
    const digits = p.q.replace(/\D/g, "");
    const parts = [
      Prisma.sql`lower(c."name") LIKE ${like}`,
      Prisma.sql`lower(c."email") LIKE ${like}`,
      Prisma.sql`c."phone" LIKE ${like}`,
    ];
    if (digits.length >= 4) parts.push(Prisma.sql`c."phoneNormalized" LIKE ${"%" + digits.slice(-10) + "%"}`);
    // CV text (FR-LST-6): match the words inside uploaded CVs.
    parts.push(Prisma.sql`EXISTS (SELECT 1 FROM "Document" d WHERE d."candidateId" = c.id AND d."searchVector" @@ websearch_to_tsquery('simple', ${p.q}))`);
    c.push(Prisma.sql`(${Prisma.join(parts, " OR ")})`);
  }
  if (p.status && !omitStatus) c.push(Prisma.sql`st."name" = ${p.status}`);
  if (p.job) c.push(Prisma.sql`pa."jobId" = ${p.job}`);
  if (p.source) c.push(Prisma.sql`COALESCE(pa."sourceId", c."sourceId") = ${p.source}`);
  if (p.tag) c.push(Prisma.sql`EXISTS (SELECT 1 FROM "CandidateTag" ct WHERE ct."candidateId" = c.id AND ct."tagId" = ${p.tag})`);
  if (p.from) c.push(Prisma.sql`pa."applyDate" >= ${p.from}::date`);
  if (p.to) c.push(Prisma.sql`pa."applyDate" <= ${p.to}::date`);
  return Prisma.join(c, " AND ");
}

function cte(user: Actor) {
  return Prisma.sql`
    WITH pa AS (
      SELECT DISTINCT ON (a."candidateId") a.*
      FROM "Application" a JOIN "Job" j ON j.id = a."jobId"
      WHERE ${visibility(user)}
      ORDER BY a."candidateId", a."applyDate" DESC, a."createdAt" DESC
    )`;
}

const FROM = Prisma.sql`
    FROM "Candidate" c
    JOIN pa ON pa."candidateId" = c.id
    JOIN "Job" j ON j.id = pa."jobId"
    JOIN "Stage" st ON st.id = pa."stageId"
    LEFT JOIN "Source" src ON src.id = COALESCE(pa."sourceId", c."sourceId")`;

export async function queryCandidates(user: Actor, p: ListParams, opts: { all?: boolean } = {}) {
  const with_ = cte(user);
  const where = filters(p, false);
  const order = Prisma.raw(`${SORTS[p.sort]} ${p.dir === "asc" ? "ASC" : "DESC"} NULLS LAST, c."id"`);
  const page = opts.all ? Prisma.empty : Prisma.sql`LIMIT ${PAGE_SIZE} OFFSET ${(p.page - 1) * PAGE_SIZE}`;

  const rows = await db.$queryRaw<CandidateRow[]>(Prisma.sql`
    ${with_}
    SELECT c.id, c."name", c."phone", c."email", c."doNotRehire",
           j."title" AS position, st."name" AS status, st."kind"::text AS kind, src."name" AS source,
           pa."applyDate", NULL::timestamp AS "interviewDate",
           GREATEST(c."updatedAt", pa."updatedAt") AS "lastUpdated"
    ${FROM}
    WHERE ${where}
    ORDER BY ${order}
    ${page}`);
  const [{ n }] = await db.$queryRaw<{ n: number }[]>(Prisma.sql`${with_} SELECT count(*)::int AS n ${FROM} WHERE ${where}`);
  return { rows, total: n };
}

/** Candidates per status for the status bar (FR-LST-5), ignoring the status filter itself. */
export async function statusCounts(user: Actor, p: ListParams) {
  return db.$queryRaw<{ status: string; n: number }[]>(Prisma.sql`
    ${cte(user)}
    SELECT st."name" AS status, count(*)::int AS n
    ${FROM}
    WHERE ${filters(p, true)}
    GROUP BY st."name", st."order"
    ORDER BY st."order"`);
}
