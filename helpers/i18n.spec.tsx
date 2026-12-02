import React from "react";
import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { LanguageProvider, useI18n } from "./i18n";
import { LanguageToggle } from "../components/LanguageToggle";

const KEY = "fight-forge-lang";

function Probe() {
  const { lang, dir, t } = useI18n();
  return (
    <p data-testid="probe">
      {lang}|{dir}|{t.appName}
    </p>
  );
}

describe("language (English / Hebrew) and text direction", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = "";
    document.documentElement.dir = "";
  });

  it("starts in English, left to right, and marks the document", () => {
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toBe("en|ltr|Fight Forge");
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("switches to Hebrew right-to-left from the toggle and remembers the choice", () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
        <Probe />
      </LanguageProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "עברית" }));
    expect(screen.getByTestId("probe").textContent).toBe("he|rtl|פייט פורג'");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("he");
    expect(window.localStorage.getItem(KEY)).toBe("he");
    expect(screen.getByRole("button", { name: "עברית" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "EN" }).getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByTestId("probe").textContent).toBe("en|ltr|Fight Forge");
    expect(window.localStorage.getItem(KEY)).toBe("en");
  });

  it("restores Hebrew from storage on the next visit", () => {
    window.localStorage.setItem(KEY, "he");
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toContain("he|rtl");
  });

  it("falls back to English for an unknown stored value", () => {
    window.localStorage.setItem(KEY, "fr");
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toContain("en|ltr");
  });

  it("still works in memory when storage is blocked", () => {
    spyOn(Storage.prototype, "getItem").and.throwError("blocked");
    spyOn(Storage.prototype, "setItem").and.throwError("blocked");
    render(
      <LanguageProvider>
        <LanguageToggle />
        <Probe />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("probe").textContent).toContain("en|ltr");
    fireEvent.click(screen.getByRole("button", { name: "עברית" }));
    expect(screen.getByTestId("probe").textContent).toContain("he|rtl");
  });

  it("refuses to be used outside the provider", () => {
    spyOn(console, "error");
    expect(() => renderHook(() => useI18n())).toThrowError("useI18n must be used inside LanguageProvider");
  });
});
