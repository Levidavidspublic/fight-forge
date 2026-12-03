import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import HistoryPage from "../pages/history";
import { apiRoutes, jsonResponse } from "./testRender";
import { renderApp } from "./renderApp.spec";
import type { AttemptRow } from "../endpoints/ff/attempts_GET.schema";

const row = (over: Partial<AttemptRow>): AttemptRow => ({
  id: 1,
  techniqueKey: "jab",
  discipline: "striking",
  score: 80,
  balance: 90,
  timing: 85,
  extension: 60,
  guard: 88,
  weakest: "extension",
  segments: [{ segment: "Right forearm", degrees: 20 }],
  createdAt: new Date("2026-11-25T18:40:00Z"),
  ...over,
});

describe("History page", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows an empty state with a way back to the moves library", async () => {
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ attempts: [] }) }) as typeof fetch);
    renderApp(<HistoryPage />);
    expect(await screen.findByText("No scored runs yet. Pick a move and record a rep.")).toBeTruthy();
    const link = screen.getByRole("link", { name: "Moves library" });
    expect(link.getAttribute("href")).toBe("/");
  });

  it("shows a load error with a retry that recovers", async () => {
    let healthy = false;
    spyOn(globalThis, "fetch").and.callFake(
      apiRoutes({
        "GET /_api/ff/attempts": () => (healthy ? jsonResponse({ attempts: [row({})] }) : jsonResponse({ error: "db down" }, 500)),
      }) as typeof fetch,
    );
    renderApp(<HistoryPage />);
    expect(await screen.findByText("Could not load. Try again.")).toBeTruthy();
    healthy = true;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    // Jasmine's expect() does not throw, so poll with a throwing check.
    await waitFor(() => {
      if (screen.queryByText("Could not load. Try again.")) throw new Error("still showing the error");
    });
    expect((await screen.findAllByText("Jab")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Could not load. Try again.")).toBeNull();
  });

  it("summarises each move (runs and best) and lists every run with its weakest element", async () => {
    const attempts = [
      row({ id: 3, techniqueKey: "jab", score: 84, createdAt: new Date("2026-11-26T12:10:00Z") }),
      row({ id: 2, techniqueKey: "jab", score: 78, weakest: "timing", createdAt: new Date("2026-11-25T18:40:00Z") }),
      row({ id: 1, techniqueKey: "sprawl", discipline: "grappling", score: 71, weakest: "balance", createdAt: new Date("2026-11-24T09:05:00Z") }),
    ];
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ attempts }) }) as typeof fetch);
    const { container } = renderApp(<HistoryPage />);
    expect(await screen.findByText("Score trend")).toBeTruthy();

    const jabLink = screen.getAllByRole("link").find((a) => a.getAttribute("href") === "/technique/jab") as HTMLElement;
    expect(within(jabLink).getByText("2 runs")).toBeTruthy();
    expect(jabLink.textContent).toContain("84");
    const sprawlLink = screen.getAllByRole("link").find((a) => a.getAttribute("href") === "/technique/sprawl") as HTMLElement;
    expect(within(sprawlLink).getByText("1 runs")).toBeTruthy();

    expect(container.querySelectorAll("details").length).toBe(3);
    expect(screen.getByText(/Weakest: Timing/)).toBeTruthy();
    expect(screen.getByText(/Weakest: Balance/)).toBeTruthy();
    // The score trend line is drawn once there are at least two runs.
    expect(container.querySelector("polyline")).not.toBeNull();
  });

  it("does not draw a trend line for a single run", async () => {
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ attempts: [row({})] }) }) as typeof fetch);
    const { container } = renderApp(<HistoryPage />);
    expect(await screen.findByText("Score trend")).toBeTruthy();
    expect(container.querySelector("polyline")).toBeNull();
  });

  it("shows the raw key for a move that is no longer in the library instead of crashing", async () => {
    spyOn(globalThis, "fetch").and.callFake(
      apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ attempts: [row({ techniqueKey: "retired-move" })] }) }) as typeof fetch,
    );
    renderApp(<HistoryPage />);
    expect((await screen.findAllByText("retired-move")).length).toBeGreaterThan(0);
  });

  it("reads in Hebrew", async () => {
    window.localStorage.setItem("fight-forge-lang", "he");
    spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/ff/attempts": () => jsonResponse({ attempts: [] }) }) as typeof fetch);
    renderApp(<HistoryPage />);
    expect(await screen.findByText("אין עדיין ריצות עם ציון. בחר תנועה וצלם חזרה.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("היסטוריה");
  });
});
