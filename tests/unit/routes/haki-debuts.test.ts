import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getCharacters } from "@/app/api/characters/route";
import { GET as getHakiKind } from "@/app/api/haki/[slug]/route";
import { GET as getHaki } from "@/app/api/haki/route";
import {
  buildCharactersListHref,
  parseCharacterFilters,
  parseDebutArc,
  parseHakiKind,
} from "@/lib/characters-catalog-url";
import {
  CHARACTER_SELECT,
  expectListResponse,
  LIMIT_CASES_CORE,
  nameOr,
  PAGE_CASES_CORE,
  Q_CASES,
} from "../../helpers/cases";
import { apiUrl, combinations, label } from "../../helpers/combos";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

const HAKI_JOIN = ", haki_filter:character_haki!inner(haki)";
const ARC_ID = "637dd95f-248c-42a8-9dc3-9ad4531c1801";

describe("parseCharacterFilters: haki and debutArc", () => {
  const parse = (qs: string) => parseCharacterFilters(new URLSearchParams(qs));

  it.each([
    ["haki=observation", "observation"],
    ["haki=Armament", "armament"],
    ["haki=conquerors", "conquerors"],
    ["haki=conqueror", "conquerors"],
    ["haki=Conqueror's", "conquerors"],
    ["haki=supreme-king", "conquerors"],
    ["haki=supreme%20king", "conquerors"],
  ])("%s → %s", (qs, haki) => {
    expect(parse(qs)).toEqual({ filters: { haki } });
  });

  it.each([
    [`debutArc=${ARC_ID}`, { id: ARC_ID }],
    [`debutArc=${ARC_ID.toUpperCase()}`, { id: ARC_ID }],
    ["debutArc=31", { number: 31 }],
    ["debutArc=1", { number: 1 }],
  ])("%s → %j", (qs, debutArc) => {
    expect(parse(qs)).toEqual({ filters: { debutArc } });
  });

  it.each([
    ["haki=color", "Invalid haki: use observation, armament or conquerors"],
    ["haki=1", "Invalid haki: use observation, armament or conquerors"],
    [
      "debutArc=wano",
      "Invalid debutArc: expected a UUID or a canon arc number",
    ],
    ["debutArc=0", "Invalid debutArc: expected a UUID or a canon arc number"],
    ["debutArc=031", "Invalid debutArc: expected a UUID or a canon arc number"],
  ])("%s is an error", (qs, error) => {
    expect(parse(qs)).toEqual({ error });
  });

  it("treats blank values as absent", () => {
    expect(parse("haki=&debutArc=%20")).toEqual({ filters: {} });
  });
});

describe("GET /api/characters?haki=", () => {
  it.each(["observation", "armament", "conquerors"])(
    "%s joins character_haki and filters on the kind",
    async (haki) => {
      respond(() => ({ data: [], count: 0 }));
      const res = await getCharacters(
        new Request(apiUrl("/api/characters", { haki })),
      );
      expect(res.status).toBe(200);
      expect(call(recorded[0], "select")).toEqual([
        CHARACTER_SELECT + HAKI_JOIN,
        { count: "exact", head: false },
      ]);
      expect(calls(recorded[0], "eq")).toEqual([
        ["haki_filter.haki", haki],
        ["canon", true],
      ]);
    },
  );

  it("strips the filter-only embed from the response", async () => {
    respond(() => ({
      data: [{ id: "c1", haki_filter: [{ haki: "conquerors" }] }],
      count: 1,
    }));
    const url = apiUrl("/api/characters", { haki: "conquerors" });
    await expectListResponse(await getCharacters(new Request(url)), {
      requestUrl: url,
      page: 1,
      limit: 20,
      total: 1,
      body: [
        {
          id: "c1",
          devil_fruits: [],
          affiliations: [],
          weapons: [],
          haki: [],
          races: [],
        },
      ],
    });
  });

  it("400 for an unknown haki without querying", async () => {
    const res = await getCharacters(
      new Request(apiUrl("/api/characters", { haki: "color" })),
    );
    expect(res.status).toBe(400);
    expect(recorded).toHaveLength(0);
  });
});

describe("GET /api/characters?debutArc=", () => {
  const ARC =
    (row: Record<string, number | null> | null) => (q: { table: string }) =>
      q.table === "arcs" ? { data: row } : { data: [], count: 0 };

  it("canon arc: characters whose first chapter is in the arc's range", async () => {
    respond(
      ARC({
        chapter_start: 909,
        chapter_end: 1057,
        episode_start: 890,
        episode_end: 1085,
      }),
    );
    await getCharacters(
      new Request(apiUrl("/api/characters", { debutArc: "31" })),
    );
    expect(recorded.map((q) => q.table)).toEqual(["arcs", "characters"]);
    expect(call(recorded[0], "eq")).toEqual(["number", 31]);
    expect(calls(recorded[1], "gte")).toEqual([["first_chapter", 909]]);
    expect(calls(recorded[1], "lte")).toEqual([["first_chapter", 1057]]);
  });

  it("running arc: no upper bound", async () => {
    respond(
      ARC({
        chapter_start: 1126,
        chapter_end: null,
        episode_start: 1156,
        episode_end: null,
      }),
    );
    await getCharacters(
      new Request(apiUrl("/api/characters", { debutArc: ARC_ID })),
    );
    expect(call(recorded[0], "eq")).toEqual(["id", ARC_ID]);
    expect(calls(recorded[1], "gte")).toEqual([["first_chapter", 1126]]);
    expect(calls(recorded[1], "lte")).toEqual([]);
  });

  it("filler arc: falls back to the first episode", async () => {
    respond(
      ARC({
        chapter_start: null,
        chapter_end: null,
        episode_start: 54,
        episode_end: 61,
      }),
    );
    await getCharacters(
      new Request(apiUrl("/api/characters", { debutArc: ARC_ID })),
    );
    expect(calls(recorded[1], "gte")).toEqual([["first_episode", 54]]);
    expect(calls(recorded[1], "lte")).toEqual([["first_episode", 61]]);
  });

  it("filler arc without episodes still has a lower bound of 0", async () => {
    respond(
      ARC({
        chapter_start: null,
        chapter_end: null,
        episode_start: null,
        episode_end: null,
      }),
    );
    await getCharacters(
      new Request(apiUrl("/api/characters", { debutArc: "2" })),
    );
    expect(calls(recorded[1], "gte")).toEqual([["first_episode", 0]]);
  });

  it("an arc that doesn't exist has no debuts (and no character query)", async () => {
    respond(ARC(null));
    const url = apiUrl("/api/characters", { debutArc: "999" });
    const res = await getCharacters(new Request(url));
    expect(recorded.map((q) => q.table)).toEqual(["arcs"]);
    await expectListResponse(res, {
      requestUrl: url,
      page: 1,
      limit: 20,
      total: 0,
      body: [],
    });
  });
});

describe("GET /api/haki", () => {
  beforeEach(() => {
    respond(() => ({
      data: [{ slug: "observation", character_haki: [{ count: 128 }] }],
      count: 3,
    }));
  });

  it.each(
    combinations({
      page: PAGE_CASES_CORE,
      limit: LIMIT_CASES_CORE,
      q: Q_CASES,
    }),
  )("every combination of page × limit × q: %#", async ({ page, limit, q }) => {
    const params = { page: page[0], limit: limit[0], q: q[0] };
    const url = apiUrl("/api/haki", params);
    const res = await getHaki(new Request(url));
    expect(recorded, label(params)).toHaveLength(1);
    expect(recorded[0].table).toBe("haki");
    expect(call(recorded[0], "select")).toEqual([
      "*, character_haki(count)",
      { count: "exact", head: false },
    ]);
    expect(calls(recorded[0], "order")).toEqual([
      ["sort", { ascending: true }],
    ]);
    expect(calls(recorded[0], "or")).toEqual(
      q[1] === undefined ? [] : [[nameOr(q[1])]],
    );
    await expectListResponse(res, {
      requestUrl: url,
      page: page[1],
      limit: limit[1],
      total: 3,
      body: [{ slug: "observation", userCount: 128 }],
    });
  });

  it("returns [] with the real total past the last page", async () => {
    respond((q) =>
      (calls(q, "select")[0][1] as { head: boolean }).head
        ? { count: 3 }
        : { error: { code: "PGRST103" } },
    );
    const url = apiUrl("/api/haki", { page: "5" });
    const res = await getHaki(new Request(url));
    expect(recorded).toHaveLength(2);
    await expectListResponse(res, {
      requestUrl: url,
      page: 5,
      limit: 20,
      total: 3,
      body: [],
    });
  });

  it("counts 0 when the junction count is missing", async () => {
    respond(() => ({
      data: [{ slug: "armament", character_haki: null }],
      count: 1,
    }));
    const body = await (await getHaki(new Request(apiUrl("/api/haki")))).json();
    expect(body).toEqual([{ slug: "armament", userCount: 0 }]);
  });

  it("answers 500 without internals on errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "XX000", message: "disk" } }));
    const res = await getHaki(new Request(apiUrl("/api/haki")));
    expect(res.status).toBe(500);
  });
});

describe("GET /api/haki/{slug}", () => {
  const ctx = (slug: string) => ({ params: Promise.resolve({ slug }) });
  const req = (slug: string) =>
    new Request(
      `https://www.onepieceapi.com/api/haki/${encodeURIComponent(slug)}`,
    );
  const person = (id: string, en: string) => ({
    id,
    name: { en },
    image_url: null,
    status: "Alive",
  });

  it.each([
    ["conquerors", "conquerors"],
    ["Conquerors", "conquerors"],
    ["ARMAMENT", "armament"],
  ])("%s → users sorted by name, with userCount", async (raw, slug) => {
    respond(() => ({
      data: {
        slug,
        character_haki: [
          { characters: person("z", "Roronoa Zoro") },
          { characters: null },
          { characters: person("b", "Boa Hancock") },
          { characters: person("a", "Boa Hancock") },
        ],
      },
    }));
    const res = await getHakiKind(req(raw), ctx(raw));
    expect(res.status).toBe(200);
    expect(call(recorded[0], "eq")).toEqual(["slug", slug]);
    expect(await res.json()).toEqual({
      slug,
      userCount: 3,
      users: [
        person("a", "Boa Hancock"),
        person("b", "Boa Hancock"),
        person("z", "Roronoa Zoro"),
      ],
    });
  });

  it("copes with a missing junction array", async () => {
    respond(() => ({ data: { slug: "observation", character_haki: null } }));
    const body = await (
      await getHakiKind(req("observation"), ctx("observation"))
    ).json();
    expect(body).toEqual({ slug: "observation", userCount: 0, users: [] });
  });

  it.each(["color", "kings", ""])(
    "404 for %j without querying",
    async (slug) => {
      const res = await getHakiKind(req(slug), ctx(slug));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({
        error: "Unknown haki: use observation, armament or conquerors",
      });
      expect(recorded).toHaveLength(0);
    },
  );

  it("404 when the row is missing, 500 on errors", async () => {
    respond(() => ({ data: null }));
    expect((await getHakiKind(req("armament"), ctx("armament"))).status).toBe(
      404,
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "XX000", message: "disk" } }));
    expect((await getHakiKind(req("armament"), ctx("armament"))).status).toBe(
      500,
    );
  });
});

describe("site catalog URL helpers", () => {
  it.each([
    [undefined, undefined],
    ["", undefined],
    ["Conquerors", "conquerors"],
    [["supreme king", "armament"], "conquerors"],
    ["color", undefined],
  ])("parseHakiKind(%j) → %j", (raw, kind) => {
    expect(parseHakiKind(raw)).toBe(kind);
  });

  it.each([
    [undefined, undefined],
    [" ", undefined],
    ["31", { number: 31 }],
    [[ARC_ID.toUpperCase()], { id: ARC_ID }],
    ["wano", undefined],
    ["0", undefined],
  ])("parseDebutArc(%j) → %j", (raw, arc) => {
    expect(parseDebutArc(raw)).toEqual(arc);
  });

  it("keeps haki and debutArc in catalog links", () => {
    expect(
      buildCharactersListHref({
        page: 2,
        limit: 12,
        q: "",
        ageBand: "all",
        haki: "conquerors",
        debutArc: "31",
      }),
    ).toBe("/characters?page=2&limit=12&haki=conquerors&debutArc=31");
  });
});
