import { TECHNIQUES, techniqueByKey, type Category, type Discipline, type GlyphName } from "./techniqueLibrary";
import { ffStrings } from "./ffStrings";
import { SEGMENTS } from "./corePose";
import { BREAKDOWN_KEYS } from "./techniqueScore";

const GLYPHS: GlyphName[] = [
  "stance", "jab", "cross", "hook", "uppercut", "frontKick", "roundKick", "knee", "elbow",
  "slip", "sprawl", "shot", "shrimp", "bridge", "standUp",
];
const DISCIPLINES: Discipline[] = ["striking", "grappling"];
const CATEGORIES: Category[] = ["stance", "punch", "kick", "elbow-knee", "defence", "takedown", "escape"];

describe("moves library", () => {
  it("has unique, URL-safe keys", () => {
    const keys = TECHNIQUES.map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("covers both disciplines and every category the UI can filter by", () => {
    for (const discipline of DISCIPLINES) {
      expect(TECHNIQUES.filter((row) => row.discipline === discipline).length).toBeGreaterThan(0);
    }
    for (const category of CATEGORIES) {
      expect(TECHNIQUES.some((row) => row.category === category)).toBeTrue();
    }
  });

  it("gives every move an English and Hebrew name, focus cues and a known glyph", () => {
    for (const row of TECHNIQUES) {
      expect(row.name.en.trim().length).toBeGreaterThan(0);
      expect(row.name.he.trim().length).toBeGreaterThan(0);
      expect(row.cues.en.length).toBeGreaterThan(0);
      expect(row.cues.he.length).toBe(row.cues.en.length);
      expect(DISCIPLINES).toContain(row.discipline);
      expect(CATEGORIES).toContain(row.category);
      expect(["basic", "mid"]).toContain(row.level);
      expect(GLYPHS).toContain(row.glyph);
    }
  });

  it("keeps move names unique so the search never shows twins", () => {
    const names = TECHNIQUES.map((row) => row.name.en.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it("is not syllabus-based: no belts or grades in any name or cue", () => {
    const text = JSON.stringify(TECHNIQUES).toLowerCase();
    expect(text).not.toMatch(/\bbelt\b|\bkyu\b|\bdan\b|syllabus|grading/);
  });

  it("finds a move by key and returns undefined for an unknown key", () => {
    expect(techniqueByKey("jab")?.name.en).toBe("Jab");
    expect(techniqueByKey("sprawl")?.discipline).toBe("grappling");
    expect(techniqueByKey("no-such-move")).toBeUndefined();
    expect(techniqueByKey("")).toBeUndefined();
  });
});

describe("UI strings (English and Hebrew)", () => {
  const en = ffStrings.en;
  const he = ffStrings.he;

  const shape = (value: unknown): unknown =>
    typeof value === "function"
      ? "fn"
      : value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))
        : typeof value;

  it("has the same keys in Hebrew as in English", () => {
    expect(shape(he)).toEqual(shape(en));
  });

  it("has no empty strings in either language", () => {
    const empties: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value === "string" && value.trim() === "") empties.push(path);
      else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => walk(v, `${path}.${k}`));
    };
    walk(en, "en");
    walk(he, "he");
    expect(empties).toEqual([]);
  });

  it("names every pose segment, breakdown key and move category in both languages", () => {
    for (const [name] of SEGMENTS) {
      expect(en.seg[name]).toBeTruthy();
      expect(he.seg[name]).toBeTruthy();
    }
    for (const key of BREAKDOWN_KEYS) {
      expect(en.bd[key]).toBeTruthy();
      expect(he.bd[key]).toBeTruthy();
      expect(en.bdNote[key]).toBeTruthy();
      expect(he.bdNote[key]).toBeTruthy();
    }
    for (const category of CATEGORIES) {
      expect(en.cat[category]).toBeTruthy();
      expect(he.cat[category]).toBeTruthy();
    }
  });

  it("formats counts, degrees and score deltas", () => {
    expect(en.movesCount(15)).toBe("15 moves");
    expect(en.runs(3)).toBe("3 runs");
    expect(en.degrees(12)).toBe("12° off");
    expect(en.personalBest(91)).toBe("Personal best 91");
    expect(en.vsLast(5)).toBe("+5 on your last run");
    expect(en.vsLast(0)).toBe("+0 on your last run");
    expect(en.vsLast(-4)).toBe("-4 on your last run");
    expect(he.vsLast(-4)).toContain("-4");
    expect(he.degrees(12)).toContain("12");
  });

  it("explains every media error the clip reader can throw", () => {
    for (const key of ["type", "duration", "decode", "unreadable"] as const) {
      expect(en.errors[key].length).toBeGreaterThan(0);
      expect(he.errors[key].length).toBeGreaterThan(0);
    }
  });
});
