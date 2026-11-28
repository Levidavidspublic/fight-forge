import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({});
export type InputType = z.infer<typeof schema>;
export type AttemptRow = {
  id: number;
  techniqueKey: string;
  discipline: string;
  score: number;
  balance: number;
  timing: number;
  extension: number;
  guard: number;
  weakest: string;
  segments: { segment: string; degrees: number }[];
  createdAt: Date;
};
export type OutputType = { attempts: AttemptRow[] };

export const getAttempts = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/ff/attempts`, { method: "GET", ...init });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};