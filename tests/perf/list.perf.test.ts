import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { DEFAULT_ROLES } from "../../src/lib/permissions";

/**
 * NFR-PER-1: list and search return in under 1 second at the 95th percentile with 10,000 candidates.
 * Needs PERF_DATABASE_URL pointing at a LOCAL, migrated, seeded Postgres. It refuses anything else,
 * because it inserts and then deletes 10,000 rows.
 */
const url = process.env.PERF_DATABASE_URL;
const local = url ? ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname) : false;
const N = 10_000;
const RUNS = 20;

const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1];

describe.skipIf(!url)("list and search performance (10,000 candidates)", () => {
  let client: pg.Client;
  let list: typeof import("@/lib/candidate-list");
  const admin = { id: "perf_admin", permissions: DEFAULT_ROLES[0].permissions };

  beforeAll(async () => {
    if (!local) throw new Error("PERF_DATABASE_URL must point at localhost. Refusing to run.");
    process.env.DATABASE_URL = url;
    client = new pg.Client({ connectionString: url });
    await client.connect();
    const stage = (await client.query(`select id from "Stage" where name='Applied' limit 1`)).rows[0];
    const tmpl = (await client.query(`select id from "PipelineTemplate" where "isDefault" limit 1`)).rows[0];
    if (!stage || !tmpl) throw new Error("Run migrations and the seed on the local database first.");
    await client.query(`insert into "User"(id,name,email,"roleId",status,"updatedAt") values('perf_admin','Perf','perf@example.test','role_admin','ACTIVE',now()) on conflict do nothing`);
    await client.query(`insert into "Job"(id,title,status,"pipelineTemplateId","updatedAt") values('perf_job','Perf engineer','OPEN',$1,now()) on conflict do nothing`, [tmpl.id]);
    await client.query(
      `insert into "Candidate"(id,name,email,"emailNormalized",phone,"phoneNormalized","updatedAt")
       select 'perf_c'||g, 'PERF Candidate '||g, 'perf'||g||'@example.test', 'perf'||g||'@example.test',
              '0300'||lpad(g::text,7,'0'), lpad(g::text,10,'3'), now()
       from generate_series(1,$1) g on conflict do nothing`, [N]);
    await client.query(
      `insert into "Application"(id,"candidateId","jobId","stageId","applyDate","updatedAt")
       select 'perf_a'||g, 'perf_c'||g, 'perf_job', $2, current_date - (g % 365), now() from generate_series(1,$1) g on conflict do nothing`, [N, stage.id]);
    await client.query(
      `insert into "Document"(id,"candidateId",type,"fileName","mimeType","sizeBytes","blobKey","addedById",text)
       select 'perf_d'||g, 'perf_c'||g, 'CV','cv'||g||'.pdf','application/pdf',1000,'cv/perf'||g, 'perf_admin',
              'Engineer with experience in Kubernetes Terraform and ' || md5(g::text)
       from generate_series(1,$1) g on conflict do nothing`, [N]);
    await client.query(`analyze "Candidate"; analyze "Application"; analyze "Document"`);
    list = await import("@/lib/candidate-list");
  });

  afterAll(async () => {
    if (!client) return;
    await client.query(`delete from "Document" where id like 'perf_d%'`);
    await client.query(`delete from "Application" where id like 'perf_a%'`);
    await client.query(`delete from "Candidate" where id like 'perf_c%'`);
    await client.query(`delete from "Job" where id='perf_job'`);
    await client.query(`delete from "User" where id='perf_admin'`);
    await client.end();
  });

  async function time(q: string, extra: Record<string, string> = {}) {
    const params = list.parseListParams({ q, ...extra });
    const ms: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t = performance.now();
      await list.queryCandidates(admin, params);
      ms.push(performance.now() - t);
    }
    return p95(ms);
  }

  it("default list page", async () => expect(await time("")).toBeLessThan(1000));
  it("search by name", async () => expect(await time("Candidate 4242")).toBeLessThan(1000));
  it("search by email", async () => expect(await time("perf777@")).toBeLessThan(1000));
  it("search by phone digits", async () => expect(await time("0300000123")).toBeLessThan(1000));
  it("search inside CV text", async () => expect(await time("kubernetes terraform")).toBeLessThan(1000));
  it("status counts for the status bar", async () => {
    const params = list.parseListParams({});
    const ms: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t = performance.now();
      await list.statusCounts(admin, params);
      ms.push(performance.now() - t);
    }
    expect(p95(ms)).toBeLessThan(1000);
  });
});
