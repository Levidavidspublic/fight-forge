import { z } from "zod";
import { User } from "../../helpers/User";
import { readSession } from "../../lib/insforge";

export const schema = z.object({});

export type OutputType =
  | {
      user: User;
    }
  | {
      error: string;
    };

export const getSession = async (
  body: z.infer<typeof schema> = {},
  init?: RequestInit,
): Promise<OutputType> => {
  void body;
  void init;
  return readSession();
};
