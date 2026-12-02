import { z } from "zod";
import { resetPassword } from "../../lib/insforge";

export const schema = z.object({
  email: z.string().email("Enter a valid email"),
  code: z.string().trim().min(1, "Enter the code from the email"),
  newPassword: z.string().min(8, "Use at least 8 characters"),
});

export type OutputType = { ok: true };

export const postResetPassword = async (
  body: z.infer<typeof schema>,
  init?: RequestInit,
): Promise<OutputType> => {
  void init;
  const validatedInput = schema.parse(body);
  return resetPassword(validatedInput);
};
