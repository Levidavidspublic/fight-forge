import { z } from "zod";
import { listReferenceKeys } from "../../lib/insforge";

export const schema = z.object({});
export type InputType = z.infer<typeof schema>;
export type OutputType = { keys: string[] };

export const getReferences = async (init?: RequestInit): Promise<OutputType> => {
  void init;
  return listReferenceKeys();
};
