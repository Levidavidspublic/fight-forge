import React from "react";
import { screen, within } from "@testing-library/react";
import { ScoreCard } from "../components/ScoreCard";
import { TechniqueGlyph } from "../components/TechniqueGlyph";
import { TECHNIQUES, type GlyphName } from "./techniqueLibrary";
import { renderApp } from "./renderApp.spec";

const breakdown = { balance: 91, timing: 88, extension: 69, guard: 86 };
const segments = [
  { segment: "Right forearm", degrees: 22 },
  { segment: "Torso", degrees: 9 },
];

describe("ScoreCard (the technique score and its breakdown)", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows the score out of 100 and all four breakdown rows with their values", () => {
    renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="extension" segments={segments} />);
    expect(screen.getByText("84")).toBeTruthy();
    expect(screen.getByText("out of 100")).toBeTruthy();
    for (const [name, value] of [["Balance", "91"], ["Timing", "88"], ["Extension", "69"], ["Guard", "86"]]) {
      const row = screen.getByText(name).closest("li") as HTMLElement;
      expect(within(row).getByText(value)).toBeTruthy();
    }
  });

  it("marks only the weakest element", () => {
    renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="extension" segments={segments} />);
    expect(screen.getAllByText("Weakest").length).toBe(1);
    const row = screen.getByText("Extension").closest("li") as HTMLElement;
    expect(within(row).getByText("Weakest")).toBeTruthy();
  });

  it("says it is the first scored run when there is no earlier run", () => {
    renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="guard" segments={[]} previous={null} />);
    expect(screen.getByText("First scored run on this move")).toBeTruthy();
  });

  it("compares with the last run and shows the personal best", () => {
    const { unmount } = renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="guard" segments={[]} previous={79} best={90} />);
    expect(screen.getByText("+5 on your last run · Personal best 90")).toBeTruthy();
    unmount();
    renderApp(<ScoreCard score={70} breakdown={breakdown} weakest="guard" segments={[]} previous={79} />);
    expect(screen.getByText("-9 on your last run")).toBeTruthy();
  });

  it("lists the segments furthest from the reference, and hides the list when there are none", () => {
    const { unmount } = renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="extension" segments={segments} />);
    expect(screen.getByText("Furthest from the reference")).toBeTruthy();
    expect(screen.getByText("Right forearm")).toBeTruthy();
    expect(screen.getByText("22° off")).toBeTruthy();
    unmount();
    renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="extension" segments={[]} />);
    expect(screen.queryByText("Furthest from the reference")).toBeNull();
  });

  it("shows an unknown segment name as it is instead of crashing", () => {
    renderApp(<ScoreCard score={50} breakdown={breakdown} weakest="timing" segments={[{ segment: "Left ear", degrees: 3 }]} />);
    expect(screen.getByText("Left ear")).toBeTruthy();
  });

  it("reads in Hebrew when the language is Hebrew", () => {
    window.localStorage.setItem("fight-forge-lang", "he");
    renderApp(<ScoreCard score={84} breakdown={breakdown} weakest="extension" segments={segments} />);
    expect(screen.getByText("מתוך 100")).toBeTruthy();
    expect(screen.getByText("הושטה")).toBeTruthy();
    expect(screen.getByText("אמה ימין")).toBeTruthy();
  });
});

describe("TechniqueGlyph (the drawn figure for each move)", () => {
  it("draws a figure for every glyph the moves library uses", () => {
    const glyphs = Array.from(new Set(TECHNIQUES.map((row) => row.glyph))) as GlyphName[];
    expect(glyphs.length).toBeGreaterThan(10);
    for (const name of glyphs) {
      const { container, unmount } = renderApp(<TechniqueGlyph name={name} />);
      expect(container.querySelector("svg")).not.toBeNull();
      expect(container.querySelectorAll("polyline").length).toBe(5);
      expect(container.querySelectorAll("circle").length).toBe(1);
      unmount();
    }
  });
});
