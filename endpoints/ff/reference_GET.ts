import superjson from "superjson";
import { db } from "../../helpers/db";
import { requireUser } from "../../helpers/requireUser";
import type { Pose } from "../../helpers/corePose";
import { schema, type OutputType } from "./reference_GET.schema";

export async function handle(request: Request) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    const { techniqueKey } = schema.parse({ techniqueKey: new URL(request.url).searchParams.get("techniqueKey") ?? "" });
    const row = await db
      .selectFrom("referencePoses")
      .select(["pose", "createdAt"])
      .where("userId", "=", user.id)
      .where("techniqueKey", "=", techniqueKey)
      .executeTakeFirst();
    return new Response(
      superjson.stringify({ pose: (row?.pose as Pose | undefined) ?? null, savedAt: row?.createdAt ?? null } satisfies OutputType),
    );
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "Failed" }), { status: 400 });
  }
}