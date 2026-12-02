import { z } from "zod";
import type { Pose } from "../../helpers/corePose";
import { readReference } from "../../lib/insforge";

export const schema = z.object({ techniqueKey: z.string().min(1).max(80) });
export type InputType = z.infer<typeof schema>;
export type OutputType = { pose: Pose | null; savedAt: Date | null };

export const getReference = async (input: InputType, init?: RequestInit): Promise<OutputType> => {
  void init;
  const { techniqueKey } = schema.parse(input);
  return readReference({ techniqueKey });
};
