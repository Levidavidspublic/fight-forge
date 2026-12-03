import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import TrainPage from "../pages/_index";
import { TECHNIQUES } from "./techniqueLibrary";
import { apiRoutes, jsonResponse } from "./testRender";
import { renderApp } from "./renderApp.spec";

const striking = TECHNIQUES.filter((row) => row.discipline === "striking");
const grappling = TECHNIQUES.filter((row) => row.discipline === "grappling");

function mockReferences(keys: string[] | "error") {
  spyOn(globalThis, "fetch").and.callFake(
    apiRoutes({
      "GET /_api/ff/references": () => (keys === "error" ? jsonResponse({ error: "db down" }, 500) : jsonResponse({ keys })),
    }) as typeof fetch,
  );
}

const moveLinks = () =>
  screen
    .queryAllByRole("link")
    .map((a) => a.getAttribute("href"))
    .filter((href): href is string => Boolean(href?.startsWith("/technique/")));

describe("Train page (moves library)", () => {
  beforeEach(() => window.localStorage.clear());

  it("lists the striking moves first, each linking to its technique page", () => {
    mockReferences([]);
    renderApp(<TrainPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Moves library");
    expect(screen.getByText(`${TECHNIQUES.length} moves`)).toBeTruthy();
    expect(moveLinks()).toEqual(striking.map((row) => `/technique/${row.key}`));
    expect(screen.getByText("Jab")).toBeTruthy();
    expect(screen.queryByText("Sprawl")).toBeNull();
  });

  it("switches to grappling and resets the category filter", () => {
    mockReferences([]);
    renderApp(<TrainPage />);
    fireEvent.click(screen.getByRole("button", { name: "Kicks" }));
    fireEvent.click(screen.getByRole("button", { name: "Grappling" }));
    expect(screen.getByRole("button", { name: "Grappling" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
    expect(moveLinks()).toEqual(grappling.map((row) => `/technique/${row.key}`));
  });

  it("filters by category", () => {
    mockReferences([]);
    renderApp(<TrainPage />);
    fireEvent.click(screen.getByRole("button", { name: "Kicks" }));
    expect(moveLinks()).toEqual(striking.filter((row) => row.category === "kick").map((row) => `/technique/${row.key}`));
  });

  it("searches by English name, ignoring case, and by Hebrew name", () => {
    mockReferences([]);
    renderApp(<TrainPage />);
    const search = screen.getByLabelText("Search moves");
    fireEvent.change(search, { target: { value: "  JAB " } });
    expect(moveLinks()).toEqual(["/technique/jab"]);
    fireEvent.change(search, { target: { value: "בעיטה" } });
    expect(moveLinks().length).toBeGreaterThan(0);
    expect(moveLinks()).toEqual(striking.filter((row) => row.name.he.includes("בעיטה")).map((row) => `/technique/${row.key}`));
  });

  it("says so when nothing matches the search", () => {
    mockReferences([]);
    renderApp(<TrainPage />);
    fireEvent.change(screen.getByLabelText("Search moves"), { target: { value: "zzzz" } });
    expect(screen.getByText("No moves match that search.")).toBeTruthy();
    expect(moveLinks()).toEqual([]);
  });

  it("marks the moves that already have a saved reference", async () => {
    mockReferences(["jab", "cross"]);
    renderApp(<TrainPage />);
    // Jasmine's expect() does not throw, so poll with a throwing check.
    await waitFor(() => {
      if (screen.queryAllByLabelText("Reference saved").length !== 2) throw new Error("badges not shown yet");
    });
    const badged = screen.getAllByLabelText("Reference saved").map((badge) => badge.closest("a")?.getAttribute("href"));
    expect(badged).toEqual(["/technique/jab", "/technique/cross"]);
  });

  it("still lists the moves when the references fail to load, and offers a retry", async () => {
    mockReferences("error");
    renderApp(<TrainPage />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Could not load. Try again.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(moveLinks().length).toBe(striking.length);
  });

  it("reads in Hebrew with Hebrew move names", () => {
    window.localStorage.setItem("fight-forge-lang", "he");
    mockReferences([]);
    renderApp(<TrainPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ספריית תנועות");
    expect(screen.getByText("ג'אב")).toBeTruthy();
  });
});
