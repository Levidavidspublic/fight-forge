import superjson from "superjson";
import { db } from "../../helpers/db";
import { requireUser } from "../../helpers/requireUser";
import { techniqueByKey } from "../../helpers/techniqueLibrary";
import { schema, type OutputType } from "./reference_POST.schema";

export async function handle(request: Request) {
  try {
    const { user, denied } = await requireUser(request);
    if (!user) return denied!;
    const { techniqueKey, pose } = schema.parse(superjson.parse(await request.text()));
    if (!techniqueByKey(techniqueKey)) {
      return new Response(superjson.stringify({ error: "Unknown move" }), { status: 400 });
    }
    await db
      .insertInto("referencePoses")
      .values({ userId: user.id, techniqueKey, pose })
      .onConflict((oc) => oc.columns(["userId", "techniqueKey"]).doUpdateSet({ pose, createdAt: new Date() }))
      .execute();
    return new Response(superjson.stringify({ ok: true } satisfies OutputType));
  } catch (error) {
    return new Response(superjson.stringify({ error: error instanceof Error ? error.message : "Failed" }), { status: 400 });
  }
}