import { z } from "zod";
import { User } from "../../helpers/User";
import { loginWithPassword } from "../../lib/insforge";

export const schema = z.object({
  email: z.string().email("Email is required"),
  password: z.string().min(1, "Password is required"),
});

export type OutputType = {
  user: User;
};

export const postLogin = async (
  body: z.infer<typeof schema>,
  init?: RequestInit,
): Promise<OutputType> => {
  void init;
  const validatedInput = schema.parse(body);
  return loginWithPassword(validatedInput);
};
