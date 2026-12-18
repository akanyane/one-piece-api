import { describe, expect, it } from "vitest";

import { GET as getBounties } from "@/app/api/bounties/route";
import { GET } from "@/app/api/characters/route";
import { GET as getDevilFruits } from "@/app/api/devil-fruits/route";
import {
  buildCharactersListHref,
  CHARACTER_SOURCES,
  parseCanon,
  parseCharacterFilters,
  parseSource,
} from "@/lib/characters-catalog-url";
import { apiUrl } from "../../helpers/combos";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

describe("parseCharacterFilters: canon", () => {
  const parse = (qs: string) => parseCharacterFilters(new URLSearchParams(qs));

  it.each([
    ["canon=true", true],
    ["canon=TRUE", true],
    ["canon=false", false],
    ["canon=%20False%20", false],
    ["canon=all", "all"],
    ["canon=ALL", "all"],
  ])("%s → %j", (qs, canon) => {
    expect(parse(qs)).toEqual({ filters: { canon } });
  });

  it.each(["canon=yes", "canon=1", "canon=both", "canon=non-canon"])(
    "%s is an error",
    (qs) => {
      expect(parse(qs)).toEqual({
        error: "Invalid canon: use true, false or all",
      });
    },
  );

  it("treats a blank value as absent", () => {
    expect(parse("canon=%20")).toEqual({ filters: {} });
  });
});

describe("GET /api/characters?canon=", () => {
  it.each([
    [{}, [["canon", true]]],
    [{ canon: "true" }, [["canon", true]]],
    [{ canon: "false" }, [["canon", false]]],
    [{ canon: "all" }, []],
  ])("%j filters with %j", async (params, eq) => {
    respond(() => ({ data: [], count: 0 }));
    const res = await GET(new Request(apiUrl("/api/characters", params)));
    expect(res.status).toBe(200);
    expect(calls(recorded[0], "eq")).toEqual(eq);
  });

  it("400 for an invalid value without querying", async () => {
    const res = await GET(
      new Request(apiUrl("/api/characters", { canon: "maybe" })),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid canon: use true, false or all",
    });
    expect(recorded).toHaveLength(0);
  });
});

describe("site catalog: canon in the URL", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    ["true", undefined],
    ["junk", undefined],
    ["false", false],
    [" FALSE ", false],
    ["all", "all"],
    [["all", "false"], "all"],
  ] as const)("parseCanon(%j) → %j", (raw, expected) => {
    expect(parseCanon(raw as string | string[] | undefined)).toBe(expected);
  });

  it.each([
    [undefined, "/characters?page=1&limit=12"],
    [true, "/characters?page=1&limit=12"],
    [false, "/characters?page=1&limit=12&canon=false"],
    ["all", "/characters?page=1&limit=12&canon=all"],
  ] as const)("buildCharactersListHref canon=%j → %s", (canon, href) => {
    expect(
      buildCharactersListHref({
        page: 1,
        limit: 12,
        q: "",
        ageBand: "all",
        canon,
      }),
    ).toBe(href);
  });
});

describe("parseCharacterFilters: source", () => {
  const parse = (qs: string) => parseCharacterFilters(new URLSearchParams(qs));

  it.each(CHARACTER_SOURCES)("source=%s implies canon=false", (source) => {
    expect(parse(`source=${source}`)).toEqual({
      filters: { source, canon: false },
    });
  });

  it.each([
    ["source=MOVIE", "movie"],
    ["source=%20Live-Action%20", "live-action"],
    ["source=game&canon=false", "game"],
    ["source=game&canon=all", "game"],
  ])("%s → %s", (qs, source) => {
    expect(parse(qs)).toEqual({ filters: { source, canon: false } });
  });

  it.each(["source=film", "source=manga", "source=movies"])(
    "%s is an error",
    (qs) => {
      expect(parse(qs)).toEqual({
        error: `Invalid source: use ${CHARACTER_SOURCES.join(", ")}`,
      });
    },
  );

  it("can't be combined with canon=true", () => {
    expect(parse("source=movie&canon=true")).toEqual({
      error: "source can't be combined with canon=true",
    });
  });

  it("treats a blank value as absent", () => {
    expect(parse("source=%20")).toEqual({ filters: {} });
  });
});

describe("GET /api/characters?source=", () => {
  it.each([
    [
      { source: "movie" },
      [
        ["canon", false],
        ["source", "movie"],
      ],
    ],
    [
      { source: "anime", canon: "all" },
      [
        ["canon", false],
        ["source", "anime"],
      ],
    ],
  ])("%j filters with %j", async (params, eq) => {
    respond(() => ({ data: [], count: 0 }));
    const res = await GET(new Request(apiUrl("/api/characters", params)));
    expect(res.status).toBe(200);
    expect(calls(recorded[0], "eq")).toEqual(eq);
  });

  it("400 for canon=true with a source, without querying", async () => {
    const res = await GET(
      new Request(apiUrl("/api/characters", { source: "game", canon: "true" })),
    );
    expect(res.status).toBe(400);
    expect(recorded).toHaveLength(0);
  });
});

describe("site catalog: source in the URL", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    ["junk", undefined],
    ["movie", "movie"],
    [" GAME ", "game"],
    [["novel", "movie"], "novel"],
  ] as const)("parseSource(%j) → %j", (raw, expected) => {
    expect(parseSource(raw as string | string[] | undefined)).toBe(expected);
  });

  it.each([
    [{ source: "movie" }, "/characters?page=1&limit=12&source=movie"],
    [
      { source: "game", canon: "all" },
      "/characters?page=1&limit=12&source=game",
    ],
    [{ canon: false }, "/characters?page=1&limit=12&canon=false"],
  ] as const)("buildCharactersListHref %j → %s", (opts, href) => {
    expect(
      buildCharactersListHref({
        page: 1,
        limit: 12,
        q: "",
        ageBand: "all",
        ...opts,
      }),
    ).toBe(href);
  });
});

describe("GET /api/devil-fruits?canon=", () => {
  it.each([
    [{}, [["canon", true]]],
    [{ canon: "true" }, [["canon", true]]],
    [{ canon: " FALSE " }, [["canon", false]]],
    [{ canon: "all" }, []],
    [{ canon: "" }, [["canon", true]]],
  ])("%j filters with %j", async (params, eq) => {
    respond(() => ({ data: [], count: 0 }));
    const res = await getDevilFruits(
      new Request(apiUrl("/api/devil-fruits", params)),
    );
    expect(res.status).toBe(200);
    expect(calls(recorded[0], "eq")).toEqual(eq);
  });

  it("400 for an invalid value without querying", async () => {
    const res = await getDevilFruits(
      new Request(apiUrl("/api/devil-fruits", { canon: "yes" })),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid canon: use true, false or all",
    });
    expect(recorded).toHaveLength(0);
  });
});

describe("GET /api/bounties?canon=", () => {
  const PLAIN = "*, characters(name, image_url, status)";
  const INNER = "*, characters!inner(name, image_url, status)";

  it.each([
    [{}, INNER, [["characters.canon", true]]],
    [{ canon: "true" }, INNER, [["characters.canon", true]]],
    [{ canon: " FALSE " }, INNER, [["characters.canon", false]]],
    [{ canon: "all" }, PLAIN, []],
    [{ canon: "all", q: "gally" }, INNER, []],
  ])("%j selects %s and filters with %j", async (params, select, eq) => {
    respond(() => ({ data: [], count: 0 }));
    const res = await getBounties(new Request(apiUrl("/api/bounties", params)));
    expect(res.status).toBe(200);
    expect(call(recorded[0], "select")[0]).toBe(select);
    expect(calls(recorded[0], "eq")).toEqual(eq);
  });

  it("400 for an invalid value without querying", async () => {
    const res = await getBounties(
      new Request(apiUrl("/api/bounties", { canon: "yes" })),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid canon: use true, false or all",
    });
    expect(recorded).toHaveLength(0);
  });
});
