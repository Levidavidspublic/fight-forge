import { useTestEnv } from "./testEnv";
import { db } from "./db";
import { handle as postAttempt } from "../endpoints/ff/attempt_POST";
import { handle as getAttempts } from "../endpoints/ff/attempts_GET";
import { handle as getReference } from "../endpoints/ff/reference_GET";
import { handle as postReference } from "../endpoints/ff/reference_POST";
import { handle as getReferences } from "../endpoints/ff/references_GET";
import { apiGet, apiPost, callArgs, dbStubs, readBody, sessionCookie, sessionUserRow, type DbStubConfig } from "./testSupport";
import { buildPose, poseFrame } from "./testPoses";

// The database is replaced by a chainable stub; each test says which rows each table returns.
function stubDb(config: DbStubConfig = {}) {
  const stubs = dbStubs({ ...config, select: { sessions: [sessionUserRow()], ...config.select } });
  spyOn(db, "selectFrom").and.callFake(stubs.select as never);
  spyOn(db, "insertInto").and.callFake(stubs.insert as never);
  spyOn(db, "deleteFrom").and.callFake(stubs.remove as never);
  spyOn(db, "updateTable").and.callFake(stubs.update as never);
  return stubs;
}

const goodAttempt = {
  techniqueKey: "jab",
  score: 84,
  breakdown: { balance: 91, timing: 88, extension: 69, guard: 86 },
  weakest: "extension" as const,
  segments: [{ segment: "Right forearm", degrees: 22 }],
};
const goodPose = buildPose((t) => poseFrame(t * 0.2, 0, 0.3));

describe("Fight Forge endpoints require a signed-in competitor", () => {
  useTestEnv();
  const cases: [string, () => Request, (request: Request) => Promise<Response>][] = [
    ["GET attempts", () => apiGet("/ff/attempts"), getAttempts],
    ["GET references", () => apiGet("/ff/references"), getReferences],
    ["GET reference", () => apiGet("/ff/reference?techniqueKey=jab"), getReference],
    ["POST reference", () => apiPost("/ff/reference", { techniqueKey: "jab", pose: goodPose }), postReference],
    ["POST attempt", () => apiPost("/ff/attempt", goodAttempt), postAttempt],
  ];

  for (const [name, request, handler] of cases) {
    it(`${name}: 401 without a session cookie, and the database is never touched`, async () => {
      const stubs = stubDb();
      const response = await handler(request());
      expect(response.status).toBe(401);
      expect((await readBody<{ error: string }>(response)).error).toBe("Not signed in");
      expect(stubs.calls.length).toBe(0);
    });

    it(`${name}: 401 with a forged session cookie`, async () => {
      stubDb();
      const forged = new Request(request().url, {
        method: request().method,
        headers: { cookie: "floot_built_app_session=not-a-real-token" },
        body: request().method === "POST" ? await request().text() : undefined,
      });
      expect((await handler(forged)).status).toBe(401);
    });

    it(`${name}: 401 when the session was signed but no longer exists in the database`, async () => {
      stubDb({ select: { sessions: [] } });
      const signed = new Request(request().url, {
        method: request().method,
        headers: { cookie: await sessionCookie() },
        body: request().method === "POST" ? await request().text() : undefined,
      });
      expect((await handler(signed)).status).toBe(401);
    });
  }
});

describe("POST /ff/attempt (save a scored run)", () => {
  useTestEnv();

  it("saves a run for the signed-in user with the move's discipline", async () => {
    const stubs = stubDb({ insert: { attempts: [{ id: 42 }] } });
    const response = await postAttempt(apiPost("/ff/attempt", goodAttempt, await sessionCookie()));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ id: 42 });
    const [values] = callArgs(stubs.calls, "insert", "attempts", "values")[0] as [Record<string, unknown>];
    expect(values["userId"]).toBe(7);
    expect(values["techniqueKey"]).toBe("jab");
    expect(values["discipline"]).toBe("striking");
    expect(values["score"]).toBe(84);
    expect(values["balance"]).toBe(91);
    expect(values["timing"]).toBe(88);
    expect(values["extension"]).toBe(69);
    expect(values["guard"]).toBe(86);
    expect(values["weakest"]).toBe("extension");
  });

  it("files a grappling move under grappling", async () => {
    const stubs = stubDb({ insert: { attempts: [{ id: 1 }] } });
    await postAttempt(apiPost("/ff/attempt", { ...goodAttempt, techniqueKey: "sprawl" }, await sessionCookie()));
    const [values] = callArgs(stubs.calls, "insert", "attempts", "values")[0] as [Record<string, unknown>];
    expect(values["discipline"]).toBe("grappling");
  });

  it("rejects an unknown move with 400 and saves nothing", async () => {
    const stubs = stubDb();
    const response = await postAttempt(apiPost("/ff/attempt", { ...goodAttempt, techniqueKey: "no-such-move" }, await sessionCookie()));
    expect(response.status).toBe(400);
    expect((await readBody<{ error: string }>(response)).error).toBe("Unknown move");
    expect(callArgs(stubs.calls, "insert", "attempts", "values").length).toBe(0);
  });

  const bad: [string, Record<string, unknown>][] = [
    ["a score above 100", { score: 101 }],
    ["a negative score", { score: -1 }],
    ["a fractional score", { score: 84.5 }],
    ["a breakdown value above 100", { breakdown: { balance: 101, timing: 1, extension: 1, guard: 1 } }],
    ["a missing breakdown key", { breakdown: { balance: 1, timing: 1, extension: 1 } }],
    ["a weakest element that is not one of the four", { weakest: "speed" }],
    ["more than 12 segments", { segments: Array.from({ length: 13 }, () => ({ segment: "Hips", degrees: 5 })) }],
    ["a segment with more than 180 degrees", { segments: [{ segment: "Hips", degrees: 181 }] }],
    ["an empty technique key", { techniqueKey: "" }],
  ];
  for (const [label, patch] of bad) {
    it(`rejects ${label} with 400 and saves nothing`, async () => {
      const stubs = stubDb();
      const response = await postAttempt(apiPost("/ff/attempt", { ...goodAttempt, ...patch }, await sessionCookie()));
      expect(response.status).toBe(400);
      expect(typeof (await readBody<{ error: string }>(response)).error).toBe("string");
      expect(callArgs(stubs.calls, "insert", "attempts", "values").length).toBe(0);
    });
  }

  it("rejects a body that is not valid JSON with 400", async () => {
    stubDb();
    const response = await postAttempt(apiPost("/ff/attempt", "this is not json", await sessionCookie()));
    expect(response.status).toBe(400);
  });

  it("answers 400 with the database error when the insert fails", async () => {
    stubDb({ failures: { attempts: new Error("db down") } });
    const response = await postAttempt(apiPost("/ff/attempt", goodAttempt, await sessionCookie()));
    expect(response.status).toBe(400);
    expect((await readBody<{ error: string }>(response)).error).toBe("db down");
  });
});

describe("GET /ff/attempts (history)", () => {
  useTestEnv();

  it("returns only this user's runs, newest first, capped at 200", async () => {
    const rows = [{ id: 2, techniqueKey: "jab", score: 80 }, { id: 1, techniqueKey: "cross", score: 70 }];
    const stubs = stubDb({ select: { attempts: rows } });
    const response = await getAttempts(apiGet("/ff/attempts", await sessionCookie()));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ attempts: rows });
    expect(callArgs(stubs.calls, "select", "attempts", "where")).toContain(jasmine.arrayContaining(["userId", "=", 7]));
    expect(callArgs(stubs.calls, "select", "attempts", "orderBy")[0]).toEqual(["createdAt", "desc"]);
    expect(callArgs(stubs.calls, "select", "attempts", "limit")[0]).toEqual([200]);
  });

  it("returns an empty list for a user with no runs", async () => {
    stubDb({ select: { attempts: [] } });
    const response = await getAttempts(apiGet("/ff/attempts", await sessionCookie()));
    expect(await readBody(response)).toEqual({ attempts: [] });
  });

  it("answers 500 with the error message when the query fails", async () => {
    stubDb({ failures: { attempts: new Error("db down") } });
    const response = await getAttempts(apiGet("/ff/attempts", await sessionCookie()));
    expect(response.status).toBe(500);
    expect((await readBody<{ error: string }>(response)).error).toBe("db down");
  });
});

describe("references (the saved reference pose per move)", () => {
  useTestEnv();

  it("GET references lists only this user's move keys", async () => {
    const stubs = stubDb({ select: { referencePoses: [{ techniqueKey: "jab" }, { techniqueKey: "sprawl" }] } });
    const response = await getReferences(apiGet("/ff/references", await sessionCookie()));
    expect(await readBody(response)).toEqual({ keys: ["jab", "sprawl"] });
    expect(callArgs(stubs.calls, "select", "referencePoses", "where")).toContain(jasmine.arrayContaining(["userId", "=", 7]));
  });

  it("GET references returns no keys for a new user", async () => {
    stubDb({ select: { referencePoses: [] } });
    const response = await getReferences(apiGet("/ff/references", await sessionCookie()));
    expect(await readBody(response)).toEqual({ keys: [] });
  });

  it("GET reference without a techniqueKey is a 400", async () => {
    stubDb();
    const response = await getReference(apiGet("/ff/reference", await sessionCookie()));
    expect(response.status).toBe(400);
  });

  it("GET reference returns null when nothing is saved for that move", async () => {
    stubDb({ select: { referencePoses: [] } });
    const response = await getReference(apiGet("/ff/reference?techniqueKey=jab", await sessionCookie()));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ pose: null, savedAt: null });
  });

  it("GET reference returns the saved pose and when it was saved, for this user and move only", async () => {
    const savedAt = new Date("2026-11-26T12:00:00Z");
    const stubs = stubDb({ select: { referencePoses: [{ pose: goodPose, createdAt: savedAt }] } });
    const response = await getReference(apiGet("/ff/reference?techniqueKey=jab", await sessionCookie()));
    const body = await readBody<{ pose: typeof goodPose; savedAt: Date }>(response);
    expect(body.pose).toEqual(goodPose);
    expect(body.savedAt.getTime()).toBe(savedAt.getTime());
    const wheres = callArgs(stubs.calls, "select", "referencePoses", "where");
    expect(wheres).toContain(jasmine.arrayContaining(["userId", "=", 7]));
    expect(wheres).toContain(jasmine.arrayContaining(["techniqueKey", "=", "jab"]));
  });

  it("POST reference saves (or replaces) the pose for this user and move", async () => {
    const stubs = stubDb();
    const response = await postReference(apiPost("/ff/reference", { techniqueKey: "jab", pose: goodPose }, await sessionCookie()));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ ok: true });
    const [values] = callArgs(stubs.calls, "insert", "referencePoses", "values")[0] as [Record<string, unknown>];
    expect(values["userId"]).toBe(7);
    expect(values["techniqueKey"]).toBe("jab");
    expect(values["pose"]).toEqual(goodPose);
    // Saving again replaces the earlier reference instead of failing or duplicating:
    // the stub runs the onConflict callback, so the real conflict target and update are checked.
    expect(callArgs(stubs.calls, "insert", "referencePoses", "onConflict").length).toBe(1);
    expect(callArgs(stubs.calls, "insert", "referencePoses", "onConflict.columns")).toEqual([[["userId", "techniqueKey"]]]);
    const updates = callArgs(stubs.calls, "insert", "referencePoses", "onConflict.doUpdateSet");
    expect(updates.length).toBe(1);
    expect(updates[0]).toEqual([{ pose: goodPose, createdAt: jasmine.any(Date) }]);
  });

  it("POST reference rejects an unknown move with 400", async () => {
    const stubs = stubDb();
    const response = await postReference(apiPost("/ff/reference", { techniqueKey: "no-such-move", pose: goodPose }, await sessionCookie()));
    expect(response.status).toBe(400);
    expect((await readBody<{ error: string }>(response)).error).toBe("Unknown move");
    expect(callArgs(stubs.calls, "insert", "referencePoses", "values").length).toBe(0);
  });

  const badPoses: [string, unknown][] = [
    ["two frames", { fps: 12, frames: goodPose.frames.slice(0, 2) }],
    ["fps zero", { fps: 0, frames: goodPose.frames }],
    ["32 landmarks per frame", { fps: 12, frames: goodPose.frames.map((frame) => frame.slice(0, 32)) }],
    ["no pose at all", undefined],
  ];
  for (const [label, pose] of badPoses) {
    it(`POST reference rejects a pose with ${label} and stores nothing`, async () => {
      const stubs = stubDb();
      const response = await postReference(apiPost("/ff/reference", { techniqueKey: "jab", pose }, await sessionCookie()));
      expect(response.status).toBe(400);
      expect(callArgs(stubs.calls, "insert", "referencePoses", "values").length).toBe(0);
    });
  }
});
