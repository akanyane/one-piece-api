import { describe, expect, it } from "vitest";

import {
  filterWords,
  LEVELS,
  parseKnown,
  THEMES,
  VOCABULARY,
} from "@/lib/vocabulary";

const words = (list: { word: string }[]) => list.map((w) => w.word);

describe("VOCABULARY", () => {
  it("has 100 unique words", () => {
    expect(new Set(words([...VOCABULARY])).size).toBe(100);
    expect(VOCABULARY).toHaveLength(100);
  });

  it.each(VOCABULARY.map((w) => [w.word, w] as const))(
    "%s is complete",
    (_, w) => {
      expect(w.kana).toMatch(/^[ぁ-んー]+$/);
      expect(w.romaji).toMatch(/^[a-zāīūēō']+$/);
      expect(w.meaning).not.toBe("");
      expect(w.note).not.toBe("");
      expect(THEMES.map((t) => t.id)).toContain(w.theme);
      expect(LEVELS.map((l) => l.id)).toContain(w.level);
      if (w.link) expect(w.link.href).toMatch(/^\/[a-z]/);
    },
  );
});

describe("filterWords", () => {
  it("returns everything without filters", () => {
    expect(filterWords(VOCABULARY, {})).toHaveLength(100);
    expect(filterWords(VOCABULARY, { q: "  " })).toHaveLength(100);
  });

  it.each([
    ["海賊", "海賊"],
    ["かいぞく", "海賊"],
    ["KAIZOKU", "海賊"],
    ["ryori", "料理人"],
    ["senni", undefined],
    ["seni", "船医"],
    ["treasure", "宝"],
  ])("finds %s", (q, expected) => {
    const found = words(filterWords(VOCABULARY, { q }));
    if (expected) expect(found).toContain(expected);
    else expect(found).toEqual([]);
  });

  it("keeps voiced kana apart", () => {
    // か must not match words that only have が.
    expect(words(filterWords(VOCABULARY, { q: "がいぞく" }))).toEqual([]);
  });

  it("does not match everything when the query folds to nothing", () => {
    expect(filterWords(VOCABULARY, { q: "'" })).toEqual([]);
  });

  it("combines theme, level and search", () => {
    const found = filterWords(VOCABULARY, {
      theme: "fruits",
      level: "beginner",
      q: "o",
    });
    expect(found.length).toBeGreaterThan(0);
    for (const w of found) {
      expect(w.theme).toBe("fruits");
      expect(w.level).toBe("beginner");
    }
  });
});

describe("parseKnown", () => {
  it("reads saved words and drops unknown entries", () => {
    expect([...parseKnown('["海","nope",3,null]')]).toEqual(["海"]);
  });

  it.each([null, "", "{", "{}", "5", "null"])("treats %s as empty", (raw) => {
    expect(parseKnown(raw).size).toBe(0);
  });
});
