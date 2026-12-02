import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect } from "vitest";

const USER_A = "00000000-0000-4000-8000-000000000001";
const USER_B = "00000000-0000-4000-8000-000000000002";

async function applyFightForge(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync("insforge/tests/auth-fixture.sql", "utf8"));
  await db.exec(readFileSync("insforge/migrations/20261202120000_fight_forge.sql", "utf8"));
  return db;
}

describe("fight forge migrations", () => {
  it("applies the domain tables and keeps Floot auth tables out", async () => {
    const db = await applyFightForge();
    const tables = await db.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual(["attempts", "reference_poses"]);
    await db.close();
  });

  it("lets a signed-in user read every reference pose and only their own attempts", async () => {
    const db = await applyFightForge();
    await db.exec(`
      INSERT INTO auth.users (id) VALUES ('${USER_A}'), ('${USER_B}');
      INSERT INTO public.attempts (
        user_id, technique_key, discipline, score, balance, timing, extension, guard, weakest, segments
      ) VALUES
        ('${USER_A}', 'jab', 'striking', 80, 80, 80, 70, 90, 'extension', '[]'::jsonb),
        ('${USER_B}', 'jab', 'striking', 10, 10, 10, 10, 10, 'guard', '[]'::jsonb);
      INSERT INTO public.reference_poses (user_id, technique_key, pose) VALUES
        ('${USER_A}', 'jab', '{"fps":12,"frames":[]}'::jsonb),
        ('${USER_B}', 'cross', '{"fps":12,"frames":[]}'::jsonb);
    `);

    await expect(
      db.exec(`
        INSERT INTO public.attempts (
          user_id, technique_key, discipline, score, balance, timing, extension, guard, weakest, segments
        ) VALUES ('${USER_A}', 'not-a-move', 'striking', 1, 1, 1, 1, 1, 'guard', '[]'::jsonb);
      `),
    ).rejects.toThrow();

    await db.exec("SET ROLE authenticated");
    await db.exec(
      `SELECT set_config('request.jwt.claims', '{"sub":"${USER_A}","role":"authenticated"}', false)`,
    );

    const attempts = await db.query<{ score: number }>("SELECT score FROM public.attempts ORDER BY score");
    expect(attempts.rows.map((row) => row.score)).toEqual([80]);

    const poses = await db.query<{ technique_key: string }>(
      "SELECT technique_key FROM public.reference_poses ORDER BY technique_key",
    );
    expect(poses.rows.map((row) => row.technique_key)).toEqual(["cross", "jab"]);

    const updated = await db.query<{ count: string }>(
      "WITH changed AS (UPDATE public.reference_poses SET pose = '{\"fps\":1}'::jsonb WHERE technique_key = 'cross' RETURNING 1) SELECT count(*)::text AS count FROM changed",
    );
    expect(updated.rows[0].count).toBe("0");

    await expect(
      db.exec(`
        INSERT INTO public.attempts (
          user_id, technique_key, discipline, score, balance, timing, extension, guard, weakest, segments
        ) VALUES ('${USER_B}', 'jab', 'striking', 1, 1, 1, 1, 1, 'guard', '[]'::jsonb);
      `),
    ).rejects.toThrow();

    await db.exec("RESET ROLE");
    await db.exec("SET ROLE anon");
    await expect(db.query("SELECT 1 FROM public.attempts")).rejects.toThrow();
    await expect(db.query("SELECT 1 FROM public.reference_poses")).rejects.toThrow();
    await db.close();
  });
});
