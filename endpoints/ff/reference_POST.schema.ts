import { z } from "zod";
import { poseSchema } from "../../helpers/poseSchema";
import { saveReference } from "../../lib/insforge";

export const schema = z.object({ techniqueKey: z.string().min(1).max(80), pose: poseSchema });
export type InputType = z.infer<typeof schema>;
export type OutputType = { ok: true };

export const postReference = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  void init;
  const validated = schema.parse(body);
  return saveReference(validated);
};
