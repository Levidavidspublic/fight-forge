import { z } from "zod";
import superjson from "superjson";
import type { Pose } from "../../helpers/corePose";

export const schema = z.object({ techniqueKey: z.string().min(1).max(80) });
export type InputType = z.infer<typeof schema>;
export type OutputType = { pose: Pose | null; savedAt: Date | null };

export const getReference = async (input: InputType, init?: RequestInit): Promise<OutputType> => {
  const { techniqueKey } = schema.parse(input);
  const result = await fetch(`/_api/ff/reference?techniqueKey=${encodeURIComponent(techniqueKey)}`, { method: "GET", ...init });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};