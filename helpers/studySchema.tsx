import { z } from "zod";

export const maxMaterialLength = 24_000;
const text = z.string().trim().min(1).max(600);

export const materialSchema = z.object({
  title: z.string().trim().min(1).max(120),
  material: z.string().trim().min(1).max(maxMaterialLength).refine((value) => !value.includes("\0")),
  language: z.enum(["en", "he"]),
});
export type Material = z.infer<typeof materialSchema>;

export const studySetSchema = z.object({
  routine: z.array(z.object({ activity: text, minutes: z.number().int().min(1).max(30) })).min(1).max(6),
  cards: z.array(z.object({ question: text, answer: text })).min(1).max(8),
});
export type StudySet = z.infer<typeof studySetSchema>;
export type Generated<T> = { mode: "ai" | "stub"; content: T };
export type SavedStudySet = Generated<StudySet> & { id: number; title: string };

export const motionSchema = z.strictObject({
  durationSeconds: z.number().min(0.2).max(120),
  medianTorsoLeanDegrees: z.number().min(0).max(90),
  maxTorsoLeanDegrees: z.number().min(0).max(90),
  medianFootSeparationPerShoulderWidth: z.number().min(0).max(20),
});

export const critiqueInputSchema = z.strictObject({
  studySetId: z.number().int().positive().max(2_147_483_647),
  language: materialSchema.shape.language,
  motion: motionSchema,
});
export type CritiqueInput = z.infer<typeof critiqueInputSchema>;

export const critiqueSchema = z.object({
  summary: text,
  criteria: z.array(z.object({
    source: text,
    observation: text,
    score: z.number().int().min(0).max(100).nullable(),
  })).max(4),
  nextFocus: text,
});
export type Critique = z.infer<typeof critiqueSchema> & { grade: number | null };
