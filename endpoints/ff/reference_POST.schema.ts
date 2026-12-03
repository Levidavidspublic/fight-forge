import { z } from "zod";
import superjson from "superjson";
import { poseSchema } from "../../helpers/poseSchema";

export const schema = z.object({ techniqueKey: z.string().min(1).max(80), pose: poseSchema });
export type InputType = z.infer<typeof schema>;
export type OutputType = { ok: true };

export const postReference = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(body);
  const result = await fetch(`/_api/ff/reference`, {
    method: "POST",
    body: superjson.stringify(validated),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};