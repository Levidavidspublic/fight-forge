import superjson from "superjson";
import { getServerUserSession } from "./getServerUserSession";
import { NotAuthenticatedError } from "./getSetServerSession";

/** Returns the signed-in user, or a 401 Response to send back. */
export async function requireUser(request: Request) {
  try {
    const { user } = await getServerUserSession(request);
    return { user, denied: null as Response | null };
  } catch (error) {
    if (error instanceof NotAuthenticatedError) {
      return { user: null, denied: new Response(superjson.stringify({ error: "Not signed in" }), { status: 401 }) };
    }
    throw error;
  }
}