import superjson from "superjson";
import { critiqueInputSchema, type Critique, type CritiqueInput, type Generated } from "../../helpers/studySchema";

export const schema = critiqueInputSchema;
export type InputType = CritiqueInput;
export type OutputType = Generated<Critique>;

export async function postStudyCritique(body: InputType): Promise<OutputType> {
  const response = await fetch("/_api/ff/study_critique", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: superjson.stringify(schema.parse(body)),
  });
  if (!response.ok) throw new Error("Could not evaluate the clip.");
  return superjson.parse<OutputType>(await response.text());
}
