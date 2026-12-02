import { z } from "zod";
import { saveAttempt } from "../../lib/insforge";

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
  void init;
  const validated = schema.parse(body);
  return saveAttempt(validated);
};
