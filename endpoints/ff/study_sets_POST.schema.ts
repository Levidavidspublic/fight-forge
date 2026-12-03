import superjson from "superjson";
import { materialSchema, type Material, type SavedStudySet } from "../../helpers/studySchema";

export const schema = materialSchema;
export type InputType = Material;
export type OutputType = SavedStudySet;

export async function postStudySet(body: InputType): Promise<OutputType> {
  const response = await fetch("/_api/ff/study_sets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: superjson.stringify(schema.parse(body)),
  });
  if (!response.ok) throw new Error("Could not create the study set.");
  return superjson.parse<OutputType>(await response.text());
}
