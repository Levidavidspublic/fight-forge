import superjson from "superjson";
import { requireUser } from "../../helpers/requireUser";
import { generateCritique } from "../../helpers/studyAi";
import { findStudyMaterial } from "../../helpers/studyStore";
import { schema } from "./study_critique_POST.schema";

export async function critiqueStudyFormRequest(request: Request, { find = findStudyMaterial, critique = generateCritique } = {}) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;

    let input;
    try {
      input = schema.parse(superjson.parse(await request.text()));
    } catch {
      return new Response(superjson.stringify({ error: "Select a study set and provide valid motion measurements." }), { status: 400 });
    }

    const { studySetId, ...measurement } = input;
    const material = await find(user.id, studySetId);
    if (material === null) {
      return new Response(superjson.stringify({ error: "Study set not found." }), { status: 404 });
    }
    return new Response(superjson.stringify(await critique(material, measurement)));
  } catch {
    return new Response(superjson.stringify({ error: "Could not evaluate the clip." }), { status: 500 });
  }
}

export function handle(request: Request) {
  return critiqueStudyFormRequest(request);
}
