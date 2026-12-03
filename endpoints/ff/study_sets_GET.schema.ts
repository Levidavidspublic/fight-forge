import { z } from "zod";
import superjson from "superjson";
import type { SavedStudySet } from "../../helpers/studySchema";

export const schema = z.object({});
export type InputType = z.infer<typeof schema>;
export type OutputType = { sets: SavedStudySet[] };

export async function getStudySets(signal?: AbortSignal): Promise<OutputType> {
  const response = await fetch("/_api/ff/study_sets", { signal });
  if (!response.ok) throw new Error("Could not load study sets.");
  return superjson.parse<OutputType>(await response.text());
}
