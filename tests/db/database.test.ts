// Integration tests for the SQL functions and constraints in supabase/migrations.
//
// Run against a database that has the migrations applied, e.g. local Supabase:
//   npx supabase start
//   TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm test
// Skipped when TEST_DATABASE_URL is not set. Each test uses its own throwaway session.

import { randomBytes, randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;

d("database", () => {
  let pool: Pool;
  let session: string;

  const device = () => randomBytes(16).toString("hex");

  /** Run a query as the service_role (what the Next.js server uses). */
  async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const c: PoolClient = await pool.connect();
    try {
      await c.query("set role service_role");
      return (await c.query(sql, params)).rows as T[];
    } finally {
      await c.query("reset role").catch(() => {});
      c.release();
    }
  }

  async function fails(p: Promise<unknown>): Promise<string> {
    try {
      await p;
    } catch (e) {
      return (e as Error).message;
    }
    throw new Error("expected failure");
  }

  const register = (dev: string, name: string) => q<{ id: string; name: string }>("select * from register_attendee($1, $2, $3)", [session, dev, name]);
  const addAquavit = async (name: string, order: number) =>
    (await q<{ id: string }>("insert into aquavits (session_id, name, display_order) values ($1, $2, $3) returning id", [session, name, order]))[0].id;
  const rate = (dev: string, aq: string, score: number, comment: string | null = null) =>
    q("select * from submit_rating($1, $2, $3, $4, $5)", [session, dev, aq, score, comment]);

  beforeAll(() => {
    pool = new Pool({ connectionString: url, max: 20 });
  });
  afterAll(async () => {
    await pool?.end();
  });
  beforeEach(async () => {
    const rows = await q<{ id: string }>("insert into party_sessions (slug) values ($1) returning id", [`test-${randomUUID()}`]);
    session = rows[0].id;
    return async () => {
      await q("delete from party_sessions where id = $1", [session]);
    };
  });

  it("rejects duplicate names ignoring case and spacing, even when simultaneous", async () => {
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => register(device(), "Ole Nordmann")));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await fails(register(device(), "ole  nordmann".replace(/\s+/g, " ")))).toContain("attendees_name_unique");
    expect(await fails(register(device(), "OLE NORDMANN"))).toContain("attendees_name_unique");
  });

  it("lets a phone rename itself only while registration is open", async () => {
    const dev = device();
    await register(dev, "Kari");
    expect((await register(dev, "Kari H"))[0].name).toBe("Kari H");
    await q("update party_sessions set registration_open = false where id = $1", [session]);
    expect(await fails(register(dev, "Kari X"))).toContain("REGISTRATION_CLOSED");
    expect(await fails(register(device(), "Newcomer"))).toContain("REGISTRATION_CLOSED");
    // Idempotent repeat of the same name is fine.
    expect((await register(dev, "Kari H"))[0].name).toBe("Kari H");
  });

  it("lets exactly one phone claim an admin-added attendee", async () => {
    const [{ id }] = await q<{ id: string }>("insert into attendees (session_id, name) values ($1, 'Late Lars') returning id", [session]);
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => q("select * from claim_attendee($1, $2, $3)", [session, device(), id])));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("keeps one rating per attendee per aquavit and only accepts them while the round is open", async () => {
    const dev = device();
    await register(dev, "Rater");
    const aq = await addAquavit("Linie", 1);
    expect(await fails(rate(dev, aq, 7))).toContain("ROUND_NOT_OPEN");

    await q("update party_sessions set registration_open = false, tasting_status = 'in_progress' where id = $1", [session]);
    await q("select open_round($1)", [session]);
    await Promise.all([rate(dev, aq, 3), rate(dev, aq, 5), rate(dev, aq, 8, "  lovely ")]);
    const rows = await q<{ score: number }>("select score, comment from ratings where aquavit_id = $1", [aq]);
    expect(rows).toHaveLength(1);

    await rate(dev, aq, 9, "   ");
    const [r] = await q<{ score: number; comment: string | null }>("select score, comment from ratings where aquavit_id = $1", [aq]);
    expect(r).toEqual({ score: 9, comment: null });

    await q("update aquavits set round_status = 'closed' where id = $1", [aq]);
    expect(await fails(rate(dev, aq, 2))).toContain("ROUND_NOT_OPEN");
    expect(await fails(rate(dev, aq, 11))).toContain("INVALID_SCORE");
    expect(await fails(rate(device(), aq, 5))).toContain("NOT_REGISTERED");
  });

  it("never has two rounds open at once", async () => {
    await addAquavit("A", 1);
    await addAquavit("B", 2);
    await addAquavit("C", 3);
    expect(await fails(q("select open_round($1)", [session]))).toContain("TASTING_NOT_IN_PROGRESS");
    await q("update party_sessions set registration_open = false, tasting_status = 'in_progress' where id = $1", [session]);
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => q("select open_round($1)", [session])));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from aquavits where session_id = $1 and round_status = 'open'", [session]);
    expect(n).toBe(1);
    const [{ name }] = await q<{ name: string }>("select name from aquavits where session_id = $1 and round_status = 'open'", [session]);
    expect(name).toBe("A");
  });

  it("does not deadlock or lose ratings when a round closes during a burst of votes", async () => {
    const devs = Array.from({ length: 12 }, device);
    for (const [i, dv] of devs.entries()) await register(dv, `Taster ${i}`);
    const aq = await addAquavit("Burst", 1);
    await q("update party_sessions set registration_open = false, tasting_status = 'in_progress' where id = $1", [session]);
    await q("select open_round($1)", [session]);

    const votes = devs.map((dv, i) => rate(dv, aq, (i % 10) + 1));
    const close = q("update aquavits set round_status = 'closed', closed_at = now() where id = $1 and round_status = 'open' returning id", [aq]);
    const results = await Promise.allSettled([...votes, close]);
    const accepted = results.slice(0, devs.length).filter((r) => r.status === "fulfilled").length;
    for (const r of results.slice(0, devs.length)) {
      if (r.status === "rejected") expect(String(r.reason)).toContain("ROUND_NOT_OPEN");
    }
    expect(results[devs.length].status).toBe("fulfilled");
    const [{ n }] = await q<{ n: number }>("select count(*)::int as n from ratings where aquavit_id = $1", [aq]);
    expect(n).toBe(accepted);
  });

  it("allows only one pending Secret Santa spin", async () => {
    const insert = () =>
      q("insert into secret_santa_draws (session_id, winner_name, candidates, winner_index) values ($1, 'X', '[]', 0)", [session]);
    const results = await Promise.allSettled([insert(), insert(), insert()]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await q("update secret_santa_draws set status = 'confirmed' where session_id = $1", [session]);
    await insert(); // a new spin is fine once the previous one is decided
  });

  it("resets tasting, Secret Santa and everything independently", async () => {
    const dev = device();
    await register(dev, "Resetter");
    await q("update attendees set secret_santa = true where session_id = $1", [session]);
    const aq = await addAquavit("R", 1);
    await q("update party_sessions set registration_open = false, tasting_status = 'in_progress' where id = $1", [session]);
    await q("select open_round($1)", [session]);
    await rate(dev, aq, 6);
    await q("insert into secret_santa_draws (session_id, winner_name, candidates, winner_index, status) values ($1, 'Resetter', '[]', 0, 'confirmed')", [session]);

    const count = async (table: string) => (await q<{ n: number }>(`select count(*)::int as n from ${table} where session_id = $1`, [session]))[0].n;

    await q("select reset_tasting($1)", [session]);
    expect(await count("ratings")).toBe(0);
    expect(await count("secret_santa_draws")).toBe(1);
    expect(await count("attendees")).toBe(1);
    expect(await count("aquavits")).toBe(1);
    const [s1] = await q<{ tasting_status: string }>("select tasting_status from party_sessions where id = $1", [session]);
    expect(s1.tasting_status).toBe("setup");

    await q("select reset_secret_santa($1)", [session]);
    expect(await count("secret_santa_draws")).toBe(0);
    expect(await count("attendees")).toBe(1);
    const [{ secret_santa }] = await q<{ secret_santa: boolean }>("select secret_santa from attendees where session_id = $1", [session]);
    expect(secret_santa).toBe(true);

    await q("select reset_session($1)", [session]);
    expect(await count("attendees")).toBe(0);
    expect(await count("aquavits")).toBe(0);
    const [s2] = await q<{ registration_open: boolean }>("select registration_open from party_sessions where id = $1", [session]);
    expect(s2.registration_open).toBe(true);
  });

  it("bumps the session version on every change (drives Realtime)", async () => {
    const version = async () => Number((await q<{ version: string }>("select version from party_sessions where id = $1", [session]))[0].version);
    const v0 = await version();
    await register(device(), "Bumper");
    const v1 = await version();
    expect(v1).toBeGreaterThan(v0);
    await addAquavit("V", 1);
    expect(await version()).toBeGreaterThan(v1);
  });

  it("hides everything but party_sessions from the public (anon) role", async () => {
    const c = await pool.connect();
    try {
      await c.query("set role anon");
      await expect(c.query("select * from party_sessions limit 1")).resolves.toBeDefined();
      for (const table of ["attendees", "aquavits", "ratings", "secret_santa_draws", "admin_login_attempts"]) {
        await expect(c.query(`select * from ${table} limit 1`)).rejects.toThrow(/permission denied/);
      }
      await expect(c.query("update party_sessions set registration_open = false")).rejects.toThrow(/permission denied/);
    } finally {
      await c.query("reset role").catch(() => {});
      c.release();
    }
  });
});
