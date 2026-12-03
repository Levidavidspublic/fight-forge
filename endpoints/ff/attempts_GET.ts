import superjson from "superjson";
import { db } from "../../helpers/db";
import { requireUser } from "../../helpers/requireUser";
import type { AttemptRow, OutputType } from "./attempts_GET.schema";

export async function handle(request: Request) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    const rows = await db
      .selectFrom("attempts")
      .select(["id", "techniqueKey", "discipline", "score", "balance", "timing", "extension", "guard", "weakest", "segments", "createdAt"])
      .where("userId", "=", user.id)
      .orderBy("createdAt", "desc")
      .limit(200)
      .execute();
    return new Response(superjson.stringify({ attempts: rows as AttemptRow[] } satisfies OutputType));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "Failed" }), { status: 500 });
  }
}