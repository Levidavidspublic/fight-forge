import superjson from "superjson";
import { requireUser } from "../../helpers/requireUser";
import { listStudySets } from "../../helpers/studyStore";
import type { OutputType } from "./study_sets_GET.schema";

export async function listStudySetsRequest(request: Request, list = listStudySets) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    return new Response(superjson.stringify({ sets: await list(user.id) } satisfies OutputType));
  } catch {
    return new Response(superjson.stringify({ error: "Could not load study sets." }), { status: 500 });
  }
}

export function handle(request: Request) {
  return listStudySetsRequest(request);
}
