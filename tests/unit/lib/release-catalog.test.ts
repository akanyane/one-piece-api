import { describe, expect, it } from "vitest";

import { catalogHref, formatReleaseDate } from "@/lib/release-catalog";

const CHAPTERS = { limits: [25, 50, 100], defaultOrder: "newest" } as const;
const MOVIES = { limits: [24], defaultOrder: "oldest" } as const;

describe("catalogHref", () => {
  it.each([
    [{}, "/chapters"],
    [{ page: 1, limit: 25, order: "newest" as const }, "/chapters"],
    [{ page: 2 }, "/chapters?page=2"],
    [{ limit: 50, page: 3 }, "/chapters?limit=50&page=3"],
    [{ order: "oldest" as const }, "/chapters?order=oldest"],
    [{ q: "romance dawn" }, "/chapters?q=romance+dawn"],
    [
      { q: "a&b", order: "oldest" as const, limit: 100, page: 4 },
      "/chapters?q=a%26b&order=oldest&limit=100&page=4",
    ],
  ])("chapters %j → %s", (state, url) => {
    expect(catalogHref("chapters", state, CHAPTERS)).toBe(url);
  });

  it("leaves out each page's own defaults", () => {
    expect(catalogHref("movies", { order: "oldest", limit: 24 }, MOVIES)).toBe(
      "/movies",
    );
    expect(catalogHref("movies", { order: "newest" }, MOVIES)).toBe(
      "/movies?order=newest",
    );
  });
});

describe("formatReleaseDate", () => {
  it.each([
    ["1997-07-19", "Jul 19, 1997"],
    ["2026-11-30", "Nov 30, 2026"],
    // UTC, so no off-by-one day in negative time zones.
    ["2000-01-01", "Jan 1, 2000"],
    [null, ""],
    [undefined, ""],
    ["", ""],
    ["July 19, 1997", ""],
    ["2026-13-40", ""],
  ])("%j → %j", (input, out) => {
    expect(formatReleaseDate(input)).toBe(out);
  });
});
