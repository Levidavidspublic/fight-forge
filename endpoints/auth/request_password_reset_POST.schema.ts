import { z } from "zod";
import { requestPasswordReset } from "../../lib/insforge";

export const schema = z.object({
  email: z.string().email("Enter a valid email"),
});

export type OutputType = { ok: true };

export const postRequestPasswordReset = async (
  body: z.infer<typeof schema>,
  init?: RequestInit,
): Promise<OutputType> => {
  void init;
  const validatedInput = schema.parse(body);
  return requestPasswordReset(validatedInput);
};
