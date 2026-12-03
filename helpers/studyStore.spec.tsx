import { useTestEnv } from "./testEnv";
import { db } from "./db";
import { findStudyMaterial, listStudySets, saveStudySet } from "./studyStore";
import type { Generated, Material, StudySet } from "./studySchema";

describe("Study set storage", () => {
  useTestEnv();
  const material: Material = { title: "Solo form", material: "Stand upright.", language: "en" };
  const result: Generated<StudySet> = {
    mode: "stub",
    content: {
      routine: [{ activity: "Recall the criterion.", minutes: 3 }],
      cards: [{ question: "What posture?", answer: "Stand upright." }],
    },
  };

  it("writes the owner, original source, mode, and generated content in one insert", async () => {
    const row = { id: 3, title: material.title, ...result };
    const execute = spyOn(db.getExecutor(), "executeQuery").and.resolveTo({ rows: [row] });
    expect(await saveStudySet(7, material, result)).toEqual(row);
    const query = execute.calls.mostRecent().args[0];
    expect(query.sql).toContain("INSERT INTO public.study_sets (user_id, title, material, mode, content)");
    expect(query.parameters).toEqual([7, material.title, material.material, result.mode, JSON.stringify(result.content)]);
  });

  it("binds the signed-in user and omits the raw material from the list", async () => {
    const execute = spyOn(db.getExecutor(), "executeQuery").and.resolveTo({ rows: [] });
    expect(await listStudySets(7)).toEqual([]);
    const query = execute.calls.mostRecent().args[0];
    expect(query.sql).toContain("SELECT id, title, mode, content");
    expect(query.sql).toContain("WHERE user_id = $1");
    expect(query.parameters).toEqual([7]);
  });

  it("binds both the owner and selected ID when retrieving study material", async () => {
    const execute = spyOn(db.getExecutor(), "executeQuery").and.resolveTo({ rows: [{ material: material.material }] });
    expect(await findStudyMaterial(7, 3)).toBe(material.material);
    const query = execute.calls.mostRecent().args[0];
    expect(query.sql).toContain("WHERE user_id = $1 AND id = $2");
    expect(query.parameters).toEqual([7, 3]);
    execute.and.resolveTo({ rows: [] });
    expect(await findStudyMaterial(7, 4)).toBeNull();
  });
});
