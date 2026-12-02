import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import TechniquePage from "../pages/technique.$techniqueKey";
import { apiRoutes, jsonResponse } from "./testRender";
import { renderApp } from "./renderApp.spec";
import { buildPose, poseFrame } from "./testPoses";

const pose = buildPose((t) => poseFrame(t * 0.2, 0, 0.3));

type Mock = { reference?: unknown | "error"; attempts?: unknown[] };

function mockApi({ reference = null, attempts = [] }: Mock = {}) {
  const spy = spyOn(globalThis, "fetch").and.callFake(
    apiRoutes({
      "GET /_api/ff/reference": () =>
        reference === "error"
          ? jsonResponse({ error: "db down" }, 500)
          : jsonResponse({ pose: reference, savedAt: reference ? new Date("2026-11-26T12:00:00Z") : null }),
      "GET /_api/ff/attempts": () => jsonResponse({ attempts }),
      "POST /_api/ff/reference": () => jsonResponse({ ok: true }),
      "POST /_api/ff/attempt": () => jsonResponse({ id: 1 }),
    }) as typeof fetch,
  );
  return spy;
}

const page = (key: string) =>
  renderApp(
    <Routes>
      <Route path="/technique/:techniqueKey" element={<TechniquePage />} />
    </Routes>,
    `/technique/${key}`,
  );

const textFile = () => new File(["not a video"], "notes.txt", { type: "text/plain" });
const chooseFile = (container: HTMLElement, file: File) => {
  const input = container.querySelector("input[type=file]") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
};

describe("Technique page", () => {
  beforeEach(() => window.localStorage.clear());

  it("says the move is missing for an unknown key, with a way back", () => {
    mockApi();
    page("no-such-move");
    expect(screen.getByRole("alert").textContent).toBe("That move is not in the library.");
    expect(screen.getByRole("link", { name: /Moves library/ }).getAttribute("href")).toBe("/");
  });

  it("shows the move, its focus cues and the privacy note", async () => {
    mockApi();
    page("jab");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Jab");
    expect(screen.getByText("Rear hand stays home on the chin")).toBeTruthy();
    expect(screen.getByText(/Striking · Punches/)).toBeTruthy();
    expect(screen.getByText("Videos stay on this device. Only scores and body points are saved.")).toBeTruthy();
    await screen.findByText("No reference yet");
  });

  it("asks for a reference first and keeps the scored run locked until one exists", async () => {
    mockApi({ reference: null });
    const { container } = page("jab");
    expect(await screen.findByText("No reference yet")).toBeTruthy();
    expect(screen.getByText("Save a reference first, then record your rep.")).toBeTruthy();
    // Only step 1 offers recording while there is no reference.
    expect(container.querySelectorAll("input[type=file]").length).toBe(1);
  });

  it("unlocks the scored run once a reference is saved, and lets the reference be replaced", async () => {
    mockApi({ reference: pose });
    const { container } = page("jab");
    expect(await screen.findByText("Reference saved")).toBeTruthy();
    expect(screen.getByText("Same camera spot, whole body in frame, feet to hands.")).toBeTruthy();
    const referenceStep = () => screen.getByText("1 · Reference").closest("section") as HTMLElement;
    const attemptStep = () => screen.getByText("2 · Your rep").closest("section") as HTMLElement;
    // With a reference saved, the capture buttons belong to the scored run (step 2).
    expect(referenceStep().querySelector("input[type=file]")).toBeNull();
    expect(attemptStep().querySelector("input[type=file]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Replace reference" }));
    // Replacing moves the capture buttons to step 1 and hides step 2's.
    expect(referenceStep().querySelector("input[type=file]")).not.toBeNull();
    expect(attemptStep().querySelector("input[type=file]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Replace reference" })).toBeNull();
    expect(container.querySelectorAll("input[type=file]").length).toBe(1);
  });

  it("shows a load error with retry when the reference cannot be loaded", async () => {
    mockApi({ reference: "error" });
    page("jab");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load. Try again.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("refuses a file that is not a video and saves nothing", async () => {
    const spy = mockApi({ reference: null });
    const { container } = page("jab");
    await screen.findByText("No reference yet");
    chooseFile(container, textFile());
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a video file.");
    const posts = spy.calls.allArgs().filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
    expect(posts.length).toBe(0);
  });

  it("refuses a non-video file for the scored run too, and does not post an attempt", async () => {
    const spy = mockApi({ reference: pose });
    const { container } = page("jab");
    await screen.findByText("Reference saved");
    chooseFile(container, textFile());
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a video file.");
    const posts = spy.calls.allArgs().filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
    expect(posts.length).toBe(0);
  });

  it("reads in Hebrew", async () => {
    window.localStorage.setItem("fight-forge-lang", "he");
    mockApi();
    page("jab");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ג'אב");
    await screen.findByText("אין רפרנס עדיין");
  });
});
