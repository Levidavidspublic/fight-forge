import { saveClassRecording } from "./classRecording";

describe("Class recording consent", () => {
  const clip = new Blob(["recorded clip"], { type: "video/webm" });

  it("refuses to write a recording without confirmation for that recording", async () => {
    const insert = jasmine.createSpy("insert");
    await expectAsync(saveClassRecording(7, clip, null, insert))
      .toBeRejectedWithError("Recording consent is required.");
    expect(insert).not.toHaveBeenCalled();
  });

  it("writes the clip, account and explicit consent together", async () => {
    const insert = jasmine.createSpy("insert").and.resolveTo(4);
    const consent = { confirmed: true as const, confirmedAt: Date.now() - 1000 };
    const result = await saveClassRecording(7, clip, consent, insert);
    expect(result.id).toBe(4);
    expect(insert).toHaveBeenCalledOnceWith({ userId: 7, clip, consent, savedAt: jasmine.any(Number) });
  });

  it("rejects empty recordings and future consent timestamps", async () => {
    const insert = jasmine.createSpy("insert");
    await expectAsync(saveClassRecording(7, clip, { confirmed: true, confirmedAt: Date.now() + 60_000 }, insert))
      .toBeRejectedWithError("Recording consent is required.");
    await expectAsync(saveClassRecording(7, new Blob(), { confirmed: true, confirmedAt: Date.now() }, insert))
      .toBeRejectedWithError("No class video to save.");
    expect(insert).not.toHaveBeenCalled();
  });
});
