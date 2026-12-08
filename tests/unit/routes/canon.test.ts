import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/characters/route";
import {
  buildCharactersListHref,
  parseCanon,
  parseCharacterFilters,
} from "@/lib/characters-catalog-url";
import { apiUrl } from "../../helpers/combos";
import { calls, recorded, respond } from "../../helpers/supabase-mock";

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
