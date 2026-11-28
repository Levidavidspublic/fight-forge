import superjson from "superjson";
import { db } from "../../helpers/db";
import { requireUser } from "../../helpers/requireUser";
import type { OutputType } from "./references_GET.schema";

export async function handle(request: Request) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    const rows = await db.selectFrom("referencePoses").select("techniqueKey").where("userId", "=", user.id).execute();
    return new Response(superjson.stringify({ keys: rows.map((row) => row.techniqueKey) } satisfies OutputType));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "Failed" }), { status: 500 });
  }
}