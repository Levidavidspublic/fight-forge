import superjson from "superjson";
import { requireUser } from "../../helpers/requireUser";
import { generateStudySet } from "../../helpers/studyAi";
import { saveStudySet } from "../../helpers/studyStore";
import { schema } from "./study_sets_POST.schema";

export async function createStudySetRequest(request: Request, { generate = generateStudySet, save = saveStudySet } = {}) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;

    let input;
    try {
      input = schema.parse(superjson.parse(await request.text()));
    } catch {
      return new Response(superjson.stringify({ error: "Enter a title and valid syllabus text." }), { status: 400 });
    }

    const result = await generate(input);
    return new Response(superjson.stringify(await save(user.id, input, result)), { status: 201 });
  } catch {
    return new Response(superjson.stringify({ error: "Could not create the study set." }), { status: 500 });
  }
}

export function handle(request: Request) {
  return createStudySetRequest(request);
}
