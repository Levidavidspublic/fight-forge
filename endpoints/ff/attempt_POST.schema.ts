import { z } from "zod";
import superjson from "superjson";

const pct = z.number().int().min(0).max(100);
export const schema = z.object({
  techniqueKey: z.string().min(1).max(80),
  score: pct,
  breakdown: z.object({ balance: pct, timing: pct, extension: pct, guard: pct }),
  weakest: z.enum(["balance", "timing", "extension", "guard"]),
  segments: z.array(z.object({ segment: z.string().max(40), degrees: z.number().min(0).max(180) })).max(12),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = { id: number };

export const postAttempt = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/ff/attempt`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};