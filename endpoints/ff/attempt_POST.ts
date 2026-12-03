import superjson from "superjson";
import { db } from "../../helpers/db";
import { requireUser } from "../../helpers/requireUser";
import { techniqueByKey } from "../../helpers/techniqueLibrary";
import { schema, type OutputType } from "./attempt_POST.schema";

export async function handle(request: Request) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    const input = schema.parse(superjson.parse(await request.text()));
    const technique = techniqueByKey(input.techniqueKey);
    if (!technique) return new Response(superjson.stringify({ error: "Unknown move" }), { status: 400 });
    const row = await db
      .insertInto("attempts")
      .values({
        userId: user.id,
        techniqueKey: input.techniqueKey,
        discipline: technique.discipline,
        score: input.score,
        balance: input.breakdown.balance,
        timing: input.breakdown.timing,
        extension: input.breakdown.extension,
        guard: input.breakdown.guard,
        weakest: input.weakest,
        segments: input.segments,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    return new Response(superjson.stringify({ id: row.id } satisfies OutputType));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "Failed" }), { status: 400 });
  }
}