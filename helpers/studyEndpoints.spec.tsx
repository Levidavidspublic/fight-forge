import { useTestEnv } from "./testEnv";
import { db } from "./db";
import { handle as getStudySets, listStudySetsRequest } from "../endpoints/ff/study_sets_GET";
import { handle as postStudySet, createStudySetRequest } from "../endpoints/ff/study_sets_POST";
import { handle as postCritique, critiqueStudyFormRequest } from "../endpoints/ff/study_critique_POST";
import { apiGet, apiPost, dbStubs, readBody, sessionCookie, sessionUserRow } from "./testSupport";
import { generateCritique, generateStudySet } from "./studyAi";
import type { CritiqueInput, Material } from "./studySchema";

const upload: Material = { title: "Form rubric", material: "Keep an upright torso.", language: "en" };
const measurement: CritiqueInput = {
  studySetId: 3,
  language: "en",
  motion: {
    durationSeconds: 2,
    medianTorsoLeanDegrees: 8,
    maxTorsoLeanDegrees: 12,
    medianFootSeparationPerShoulderWidth: 1,
  },
};

describe("Study endpoints", () => {
  useTestEnv();

  beforeEach(() => {
    const stubs = dbStubs({ select: { sessions: [sessionUserRow()] } });
    spyOn(db, "selectFrom").and.callFake(stubs.select as never);
    spyOn(db, "updateTable").and.callFake(stubs.update as never);
    spyOn(db, "deleteFrom").and.callFake(stubs.remove as never);
  });

  it("requires sign-in on all three routes before accessing study data", async () => {
    expect((await getStudySets(apiGet("/ff/study_sets"))).status).toBe(401);
    expect((await postStudySet(apiPost("/ff/study_sets", upload))).status).toBe(401);
    expect((await postCritique(apiPost("/ff/study_critique", measurement))).status).toBe(401);
    expect(db.selectFrom).not.toHaveBeenCalled();
  });

  it("passes the authenticated account to the study set listing", async () => {
    const list = jasmine.createSpy("list").and.resolveTo([]);
    const response = await listStudySetsRequest(apiGet("/ff/study_sets", await sessionCookie()), list);
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ sets: [] });
    expect(list).toHaveBeenCalledOnceWith(7);
  });

  it("generates and saves a set with its material and authenticated owner", async () => {
    const result = await generateStudySet(upload, {});
    const generate = jasmine.createSpy("generate").and.resolveTo(result);
    const saved = { id: 3, title: upload.title, ...result };
    const save = jasmine.createSpy("save").and.resolveTo(saved);
    const response = await createStudySetRequest(apiPost("/ff/study_sets", upload, await sessionCookie()), { generate, save });
    expect(response.status).toBe(201);
    expect(generate).toHaveBeenCalledOnceWith(upload);
    expect(save).toHaveBeenCalledOnceWith(7, upload, result);
    expect(await readBody<unknown>(response)).toEqual(saved);
  });

  it("rejects invalid material before generation and after generation failures stores nothing", async () => {
    const generate = jasmine.createSpy("generate").and.rejectWith(new Error("provider failed"));
    const save = jasmine.createSpy("save");
    const cookie = await sessionCookie();
    const invalid = await createStudySetRequest(apiPost("/ff/study_sets", { ...upload, material: "  " }, cookie), { generate, save });
    expect(invalid.status).toBe(400);
    expect(generate).not.toHaveBeenCalled();

    const unavailable = await createStudySetRequest(apiPost("/ff/study_sets", upload, cookie), { generate, save });
    expect(unavailable.status).toBe(500);
    expect(save).not.toHaveBeenCalled();
  });

  it("retrieves source text using both the owner and the selected set ID", async () => {
    const find = jasmine.createSpy("find").and.resolveTo(upload.material);
    const result = await generateCritique(upload.material, measurement, {});
    const critique = jasmine.createSpy("critique").and.resolveTo(result);
    const request = apiPost("/ff/study_critique", measurement, await sessionCookie());
    const response = await critiqueStudyFormRequest(request, { find, critique });
    expect(response.status).toBe(200);
    expect(find).toHaveBeenCalledOnceWith(7, 3);
    expect(critique).toHaveBeenCalledOnceWith(upload.material, { language: "en", motion: measurement.motion });
    expect(await readBody<unknown>(response)).toEqual(result);
  });

  it("does not critique missing or other users' sets", async () => {
    const find = jasmine.createSpy("find").and.resolveTo(null);
    const critique = jasmine.createSpy("critique");
    const response = await critiqueStudyFormRequest(apiPost("/ff/study_critique", measurement, await sessionCookie()), { find, critique });
    expect(response.status).toBe(404);
    expect(critique).not.toHaveBeenCalled();
  });

  it("rejects unexpected clip data and malformed metrics before looking up the source", async () => {
    const find = jasmine.createSpy("find");
    const cookie = await sessionCookie();
    for (const body of [
      { ...measurement, video: "unexpected" },
      { ...measurement, motion: { ...measurement.motion, durationSeconds: -1 } },
    ]) {
      const response = await critiqueStudyFormRequest(apiPost("/ff/study_critique", body, cookie), { find });
      expect(response.status).toBe(400);
    }
    expect(find).not.toHaveBeenCalled();
  });
});
