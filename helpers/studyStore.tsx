import { sql } from "kysely";
import { db } from "./db";
import type { Generated, Material, SavedStudySet, StudySet } from "./studySchema";

// SQL targets the migration directly so Floot owns the generated DB schema throughout import.
export async function saveStudySet(userId: number, input: Material, result: Generated<StudySet>) {
  const { rows } = await sql<SavedStudySet>`
    INSERT INTO public.study_sets (user_id, title, material, mode, content)
    VALUES (${userId}, ${input.title}, ${input.material}, ${result.mode}, ${JSON.stringify(result.content)}::jsonb)
    RETURNING id, title, mode, content
  `.execute(db);
  return rows[0];
}

export async function listStudySets(userId: number) {
  const { rows } = await sql<SavedStudySet>`
    SELECT id, title, mode, content
    FROM public.study_sets
    WHERE user_id = ${userId}
    ORDER BY id DESC
    LIMIT 30
  `.execute(db);
  return rows;
}

export async function findStudyMaterial(userId: number, id: number) {
  const { rows } = await sql<{ material: string }>`
    SELECT material FROM public.study_sets WHERE user_id = ${userId} AND id = ${id}
  `.execute(db);
  return rows[0]?.material ?? null;
}
