import { generateCritique, generateStudySet } from "./studyAi";
import type { Material } from "./studySchema";

const material: Material = {
  title: "Solo form",
  material: "Median torso lean should be below 10 degrees.",
  language: "en",
};
const motion = {
  durationSeconds: 2,
  medianTorsoLeanDegrees: 5,
  maxTorsoLeanDegrees: 8,
  medianFootSeparationPerShoulderWidth: 1.2,
};

function completion(content: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }));
}

describe("Study AI", () => {
  it("uses a labelled offline study set with source text and does not fetch with an unset key", async () => {
    const fetchSpy = spyOn(globalThis, "fetch");
    const result = await generateStudySet(material, { apiKey: undefined });
    expect(result.mode).toBe("stub");
    expect(result.content.routine.length).toBeGreaterThan(0);
    expect(result.content.cards[0].answer).toBe(material.material);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns measurements and an ungraded offline critique with a syllabus excerpt", async () => {
    const fetchSpy = spyOn(globalThis, "fetch");
    const result = await generateCritique(material.material, { language: "en", motion }, {});
    expect(result.mode).toBe("stub");
    expect(result.content.grade).toBeNull();
    expect(result.content.criteria[0].source).toBe(material.material);
    expect(result.content.criteria[0].observation).toContain("5°");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends syllabus data to the DeepInfra JSON endpoint and validates the response", async () => {
    const content = {
      routine: [{ activity: "Recall the torso posture criterion.", minutes: 3 }],
      cards: [{ question: "What is the lean threshold?", answer: "Below 10 degrees." }],
    };
    const fetchSpy = spyOn(globalThis, "fetch").and.resolveTo(completion(content));
    expect(await generateStudySet(material, { apiKey: "test-placeholder" })).toEqual({ mode: "ai", content });
    const [url, options] = fetchSpy.calls.mostRecent().args;
    expect(url).toBe("https://api.deepinfra.com/v1/openai/chat/completions");
    const body = JSON.parse(String(options?.body));
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(JSON.parse(body.messages[1].content)).toEqual(material);
  });

  it("computes a grade for scored syllabus criteria", async () => {
    spyOn(globalThis, "fetch").and.resolveTo(completion({
      summary: "The measured median meets the threshold.",
      criteria: [{ source: material.material, observation: "Median lean: 5 degrees.", score: 90 }],
      nextFocus: "Recheck the measurement with a level camera.",
    }));
    const result = await generateCritique(material.material, { language: "en", motion }, { apiKey: "test-placeholder" });
    expect(result.mode).toBe("ai");
    expect(result.content.grade).toBe(90);
  });

  it("rejects a critique that invents a source quote", async () => {
    spyOn(globalThis, "fetch").and.resolveTo(completion({
      summary: "Practice posture.",
      criteria: [{ source: "Invented requirement", observation: "Lean of 5 degrees.", score: 90 }],
      nextFocus: "Review the syllabus.",
    }));
    await expectAsync(
      generateCritique(material.material, { language: "en", motion }, { apiKey: "test-placeholder" }),
    ).toBeRejectedWithError("Study AI is temporarily unavailable.");
  });

  it("returns a generic error when the upstream response fails or has invalid data", async () => {
    const fetchSpy = spyOn(globalThis, "fetch").and.resolveTo(new Response("Private upstream detail", { status: 500 }));
    await expectAsync(generateStudySet(material, { apiKey: "test-placeholder" }))
      .toBeRejectedWithError("Study AI is temporarily unavailable.");
    fetchSpy.and.resolveTo(completion({ routine: [], cards: [] }));
    await expectAsync(generateStudySet(material, { apiKey: "test-placeholder" }))
      .toBeRejectedWithError("Study AI is temporarily unavailable.");
  });
});
