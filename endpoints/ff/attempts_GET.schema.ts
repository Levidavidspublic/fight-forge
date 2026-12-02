import { z } from "zod";
import { listAttempts, type AttemptRecord } from "../../lib/insforge";

export const schema = z.object({});
export type InputType = z.infer<typeof schema>;
export type AttemptRow = AttemptRecord;
export type OutputType = { attempts: AttemptRow[] };

export const getAttempts = async (init?: RequestInit): Promise<OutputType> => {
  void init;
  return listAttempts();
};
