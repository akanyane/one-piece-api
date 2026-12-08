import { describe, expect, it, vi } from "vitest";

import { GET as getCharacters } from "@/app/api/characters/route";
import { GET as getRace } from "@/app/api/races/[id]/route";
import { GET as getRaces } from "@/app/api/races/route";
import { normalizeApiPath, trackedParams } from "@/lib/api-usage";
import {
  buildCharactersListHref,
  parseCharacterFilters,
  parseRaceSlug,
} from "@/lib/characters-catalog-url";
import {
  CHARACTER_SELECT,
  expectListResponse,
  nameOr,
} from "../../helpers/cases";
import { apiUrl } from "../../helpers/combos";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

const race = (id: string, en: string, count: number | null) => ({
  id,
  name: { en },
  character_races: count === null ? null : [{ count }],
});
const api = (id: string, en: string, memberCount: number) => ({
  id,
  name: { en },
  memberCount,
});

describe("GET /api/races", () => {
  const ROWS = [
    race("r3", "Giants", 55),
    race("r1", "Humans", 1006),
    race("r4", "Fish-Men", 44),
    race("r2", "Oni", null),
    race("r5", "Dwarves", 44),
  ];

  it("sorts by member count, then name, then id, and paginates in memory", async () => {
    respond(() => ({ data: ROWS }));
    const url = apiUrl("/api/races", { limit: "2", page: "2" });
    const res = await getRaces(new Request(url));
    expect(call(recorded[0], "select")).toEqual(["*, character_races(count)"]);
    await expectListResponse(res, {
      requestUrl: url,
      page: 2,
      limit: 2,
      total: 5,
      // Humans, Giants | Dwarves, Fish-Men (44 each, by name) | Oni (0)
      body: [api("r5", "Dwarves", 44), api("r4", "Fish-Men", 44)],
    });
  });

  it("ties on count and name fall back to id", async () => {
    respond(() => ({ data: [race("b", "Same", 1), race("a", "Same", 1)] }));
    const body = await (
      await getRaces(new Request(apiUrl("/api/races")))
    ).json();
    expect(body.map((r: { id: string }) => r.id)).toEqual(["a", "b"]);
  });

  it.each([
    ["natural", "natural"],
    [" Artificial ", "artificial"],
  ])("kind=%j filters on %s, q searches names", async (kind, expected) => {
    respond(() => ({ data: [] }));
    await getRaces(new Request(apiUrl("/api/races", { kind, q: "mink" })));
    expect(calls(recorded[0], "or")).toEqual([[nameOr("mink")]]);
    expect(calls(recorded[0], "eq")).toEqual([["kind", expected]]);
  });

  it("copes with no rows", async () => {
    respond(() => ({ data: null }));
    const url = apiUrl("/api/races");
    await expectListResponse(await getRaces(new Request(url)), {
      requestUrl: url,
      page: 1,
      limit: 20,
      total: 0,
      body: [],
    });
  });

  it("400 for an unknown kind without querying", async () => {
    const res = await getRaces(
      new Request(apiUrl("/api/races", { kind: "magic" })),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid kind: use natural or artificial",
    });
    expect(recorded).toHaveLength(0);
  });

  it("500 without internals on errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "XX000", message: "disk" } }));
    expect((await getRaces(new Request(apiUrl("/api/races")))).status).toBe(
      500,
    );
  });
});

describe("GET /api/races/{id}", () => {
  const ID = "637dd95f-248c-42a8-9dc3-9ad4531c1801";
  const req = (id: string) =>
    new Request(
      `https://www.onepieceapi.com/api/races/${encodeURIComponent(id)}`,
    );
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

  it.each([
    [ID, ["id", ID]],
    [ID.toUpperCase(), ["id", ID]],
    ["fish-men", ["slug", "fish-men"]],
    ["Mink-Tribe", ["slug", "mink-tribe"]],
  ])("200 for %s, looked up by %j", async (raw, eq) => {
    respond(() => ({ data: race("r", "Fish-Men", 44) }));
    const res = await getRace(req(raw), ctx(raw));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(api("r", "Fish-Men", 44));
    expect(call(recorded[0], "eq")).toEqual(eq);
  });

  it.each(["fish men", "-fish", "fish--men", "%00", ""])(
    "400 for %j without querying",
    async (raw) => {
      const res = await getRace(req(raw), ctx(raw));
      expect(res.status).toBe(400);
      expect(recorded).toHaveLength(0);
    },
  );

  it("404 when missing, 500 on errors", async () => {
    respond(() => ({ data: null }));
    expect((await getRace(req("oni"), ctx("oni"))).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "XX000", message: "disk" } }));
    expect((await getRace(req("oni"), ctx("oni"))).status).toBe(500);
  });
});

describe("GET /api/characters?race=", () => {
  it("joins character_races and filters on the slug", async () => {
    respond(() => ({
      data: [{ id: "c", race_filter: [{ race: "fish-men" }] }],
      count: 1,
    }));
    const url = apiUrl("/api/characters", { race: "Fish-Men" });
    const res = await getCharacters(new Request(url));
    expect(call(recorded[0], "select")).toEqual([
      `${CHARACTER_SELECT}, race_filter:character_races!inner(race)`,
      { count: "exact", head: false },
    ]);
    expect(calls(recorded[0], "eq")).toEqual([
      ["race_filter.race", "fish-men"],
      ["canon", true],
    ]);
    await expectListResponse(res, {
      requestUrl: url,
      page: 1,
      limit: 20,
      total: 1,
      body: [
        {
          id: "c",
          devil_fruits: [],
          affiliations: [],
          weapons: [],
          haki: [],
          races: [],
        },
      ],
    });
  });

  it.each(["fish men", "-x", "a--b"])("400 for race=%j", async (race) => {
    expect(parseCharacterFilters(new URLSearchParams({ race }))).toEqual({
      error: "Invalid race: expected a race slug like fish-men",
    });
    const res = await getCharacters(
      new Request(apiUrl("/api/characters", { race })),
    );
    expect(res.status).toBe(400);
    expect(recorded).toHaveLength(0);
  });
});

describe("races in usage tracking", () => {
  it.each([
    ["/api/races", "/api/races"],
    ["/api/races/fish-men", "/api/races/{slug}"],
    ["/api/races/637dd95f-248c-42a8-9dc3-9ad4531c1801", "/api/races/{id}"],
    ["/api/races/fish men", "/api/races/{invalid}"],
  ])("%s → %s", (path, out) => expect(normalizeApiPath(path)).toBe(out));

  it("records the slug, kind and the race filter", () => {
    expect(
      trackedParams(
        "/api/races/{slug}",
        new URLSearchParams(),
        "/api/races/Mink-Tribe",
      ),
    ).toEqual([{ param: "slug", value: "mink-tribe" }]);
    expect(
      trackedParams("/api/races", new URLSearchParams("kind=Natural")),
    ).toEqual([{ param: "kind", value: "natural" }]);
    expect(
      trackedParams("/api/characters", new URLSearchParams("race=fish-men")),
    ).toEqual([{ param: "race", value: "fish-men" }]);
  });
});

describe("site catalog: race param", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    [" Fish-Men ", "fish-men"],
    [["mink-tribe", "x"], "mink-tribe"],
    ["fish men", undefined],
  ])("parseRaceSlug(%j) → %j", (raw, slug) => {
    expect(parseRaceSlug(raw)).toBe(slug);
  });

  it("keeps the race in catalog links", () => {
    expect(
      buildCharactersListHref({
        page: 1,
        limit: 12,
        q: "",
        ageBand: "all",
        race: "giants",
      }),
    ).toBe("/characters?page=1&limit=12&race=giants");
  });
});
