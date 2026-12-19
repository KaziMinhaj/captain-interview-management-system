/** Pure parsing of candidate-list URL parameters (no database access). */
export const PAGE_SIZE = 25;

export type ListParams = {
  q: string;
  status: string; // stage name
  job: string;
  source: string;
  tag: string;
  from: string; // apply date range
  to: string;
  sort: SortKey;
  dir: "asc" | "desc";
  page: number;
};

export const SORTS = {
  name: 'c."name"',
  phone: 'c."phone"',
  position: 'j."title"',
  status: 'st."name"',
  source: 'src."name"',
  applyDate: 'pa."applyDate"',
  updated: '"lastUpdated"',
} as const;
export type SortKey = keyof typeof SORTS;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function parseListParams(sp: Record<string, string | string[] | undefined>): ListParams {
  const sort = one(sp.sort) as SortKey;
  return {
    q: one(sp.q).trim().slice(0, 100),
    status: one(sp.status),
    job: one(sp.job),
    source: one(sp.source),
    tag: one(sp.tag),
    from: isDate(one(sp.from)) ? one(sp.from) : "",
    to: isDate(one(sp.to)) ? one(sp.to) : "",
    sort: sort in SORTS ? sort : "applyDate",
    dir: one(sp.dir) === "asc" ? "asc" : "desc",
    page: Math.max(1, Number(one(sp.page)) || 1),
  };
}

