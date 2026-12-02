import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import superjson from "superjson";
import { useFightForge } from "./useFightForge";
import { apiRoutes, jsonResponse, makeQueryClient } from "./testRender";
import { buildPose, poseFrame } from "./testPoses";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQueryClient()}>{children}</QueryClientProvider>
);

// Jasmine's expect() does not throw, so poll with a throwing check.
const until = (check: () => boolean) =>
  waitFor(() => {
    if (!check()) throw new Error("not yet");
  });

const calls = (spy: jasmine.Spy, method: string, path: string) =>
  spy.calls
    .allArgs()
    .filter(([input, init]) => new URL(String(input), "http://localhost").pathname === path && ((init as RequestInit | undefined)?.method ?? "GET") === method);

describe("useFightForge (data hooks for references and attempts)", () => {
  const pose = buildPose((t) => poseFrame(t * 0.2));
  const attempt = {
    techniqueKey: "jab",
    score: 80,
    breakdown: { balance: 90, timing: 80, extension: 70, guard: 85 },
    weakest: "extension" as const,
    segments: [],
  };

  it("lists the move keys that have a reference", async () => {
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/references": () => jsonResponse({ keys: ["jab", "cross"] }) }) as typeof fetch);
    const { result } = renderHook(() => useFightForge().useReferences(), { wrapper });
    await until(() => result.current.isSuccess);
    expect(result.current.data?.keys).toEqual(["jab", "cross"]);
  });

  it("asks for one move's reference by its key", async () => {
    const spy = spyOn(globalThis, "fetch").and.callFake(
      apiRoutes({ "GET /_api/ff/reference": () => jsonResponse({ pose: null, savedAt: null }) }) as typeof fetch,
    );
    const { result } = renderHook(() => useFightForge().useReference("lead-hook"), { wrapper });
    await until(() => result.current.isSuccess);
    expect(String(calls(spy, "GET", "/_api/ff/reference")[0][0])).toContain("techniqueKey=lead-hook");
    expect(result.current.data?.pose).toBeNull();
  });

  it("reports an error when attempts cannot be loaded", async () => {
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ error: "Not signed in" }, 401) }) as typeof fetch);
    const { result } = renderHook(() => useFightForge().useAttempts(), { wrapper });
    await until(() => result.current.isError);
    expect((result.current.error as Error).message).toBe("Not signed in");
  });

  it("saving a reference posts the pose and refreshes the reference list and that move's reference", async () => {
    const spy = spyOn(globalThis, "fetch").and.callFake(
      apiRoutes({
        "GET /_api/ff/references": () => jsonResponse({ keys: [] }),
        "GET /_api/ff/reference": () => jsonResponse({ pose: null, savedAt: null }),
        "POST /_api/ff/reference": () => jsonResponse({ ok: true }),
      }) as typeof fetch,
    );
    const { result } = renderHook(
      () => {
        const ff = useFightForge();
        return { list: ff.useReferences(), one: ff.useReference("jab"), save: ff.useSaveReference() };
      },
      { wrapper },
    );
    await until(() => result.current.list.isSuccess && result.current.one.isSuccess);
    await act(async () => {
      await result.current.save.mutateAsync({ techniqueKey: "jab", pose });
    });
    const [post] = calls(spy, "POST", "/_api/ff/reference");
    expect(superjson.parse<{ techniqueKey: string }>(String((post[1] as RequestInit).body)).techniqueKey).toBe("jab");
    await until(() => calls(spy, "GET", "/_api/ff/references").length === 2 && calls(spy, "GET", "/_api/ff/reference").length === 2);
  });

  it("saving an attempt posts it and refreshes the history", async () => {
    const spy = spyOn(globalThis, "fetch").and.callFake(
      apiRoutes({
        "GET /_api/ff/attempts": () => jsonResponse({ attempts: [] }),
        "POST /_api/ff/attempt": () => jsonResponse({ id: 5 }),
      }) as typeof fetch,
    );
    const { result } = renderHook(
      () => {
        const ff = useFightForge();
        return { history: ff.useAttempts(), save: ff.useSaveAttempt() };
      },
      { wrapper },
    );
    await until(() => result.current.history.isSuccess);
    await act(async () => {
      await result.current.save.mutateAsync(attempt);
    });
    expect(calls(spy, "POST", "/_api/ff/attempt").length).toBe(1);
    await until(() => calls(spy, "GET", "/_api/ff/attempts").length === 2);
  });

  it("surfaces the server's message when saving an attempt fails", async () => {
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "POST /_api/ff/attempt": () => jsonResponse({ error: "Unknown move" }, 400) }) as typeof fetch);
    const { result } = renderHook(() => useFightForge().useSaveAttempt(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(attempt).catch(() => undefined);
    });
    await until(() => result.current.isError);
    expect((result.current.error as Error).message).toBe("Unknown move");
  });
});
