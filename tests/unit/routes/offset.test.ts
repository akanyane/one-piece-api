import { describe, expect, it } from "vitest";

import { GET as affiliations } from "@/app/api/affiliations/route";
import { GET as arcs } from "@/app/api/arcs/route";
import { GET as bounties } from "@/app/api/bounties/route";
import { GET as chapters } from "@/app/api/chapters/route";
import { GET as characters } from "@/app/api/characters/route";
import { GET as devilFruits } from "@/app/api/devil-fruits/route";
import { GET as episodes } from "@/app/api/episodes/route";
import { GET as haki } from "@/app/api/haki/route";
import { GET as islands } from "@/app/api/islands/route";
import { GET as movies } from "@/app/api/movies/route";
import { GET as races } from "@/app/api/races/route";
import { GET as ships } from "@/app/api/ships/route";
import { GET as volumes } from "@/app/api/volumes/route";
import { GET as weapons } from "@/app/api/weapons/route";
import { MAX_OFFSET, parsePagination } from "@/lib/api-params";
import { apiPage } from "@/lib/api-response";
import { parseLink } from "../../helpers/cases";
import { apiUrl } from "../../helpers/combos";
import { call, recorded, respond } from "../../helpers/supabase-mock";

describe("parsePagination: offset", () => {
  const parse = (qs: string) => parsePagination(new URLSearchParams(qs));

  it.each([
    ["offset=40", { page: 3, limit: 20, offset: 40 }],
    ["offset=0", { page: 1, limit: 20, offset: 0 }],
    ["offset=45&limit=10", { page: 5, limit: 10, offset: 45 }],
    ["offset=-5", { page: 1, limit: 20, offset: 0 }],
    ["offset=7.9", { page: 1, limit: 20, offset: 7 }],
    ["offset=1e3", { page: 51, limit: 20, offset: 1000 }],
    // Offset wins over page.
    ["offset=10&page=9", { page: 1, limit: 20, offset: 10 }],
    [
      `offset=${MAX_OFFSET * 10}&limit=100`,
      { page: 10_000, limit: 100, offset: MAX_OFFSET },
    ],
  ])("%s → %j", (qs, out) => {
    expect(parse(qs)).toEqual(out);
  });

  it.each(["offset=", "offset=%20", "offset=abc", "offset=Infinity"])(
    "%s counts as absent (page paging)",
    (qs) => {
      expect(parse(`${qs}&page=2`)).toEqual({ page: 2, limit: 20 });
    },
  );
});

describe("apiPage: offset links", () => {
  const links = (
    url: string,
    opts: { offset: number; limit: number; total: number },
  ) =>
    parseLink(
      apiPage(new Request(url), [], { page: 1, ...opts }).headers.get("link"),
    );

  it("pages with offset and drops page, keeping other params", () => {
    const l = links(
      "https://x.dev/api/chapters?offset=40&page=9&q=dawn&limit=20",
      {
        offset: 40,
        limit: 20,
        total: 100,
      },
    );
    expect(
      Object.fromEntries(Object.entries(l).map(([k, u]) => [k, u.search])),
    ).toEqual({
      first: "?offset=0&q=dawn&limit=20",
      prev: "?offset=20&q=dawn&limit=20",
      next: "?offset=60&q=dawn&limit=20",
      last: "?offset=80&q=dawn&limit=20",
    });
  });

  it("no prev at 0, no next at the end, prev clamped past the end", () => {
    const start = links("https://x.dev/api/ships?offset=0", {
      offset: 0,
      limit: 20,
      total: 50,
    });
    expect(Object.keys(start).sort()).toEqual(["first", "last", "next"]);
    expect(start.last.searchParams.get("offset")).toBe("40");
    const past = links("https://x.dev/api/ships?offset=500", {
      offset: 500,
      limit: 20,
      total: 50,
    });
    expect(Object.keys(past).sort()).toEqual(["first", "last", "prev"]);
    expect(past.prev.searchParams.get("offset")).toBe("40");
    const empty = links("https://x.dev/api/ships?offset=5", {
      offset: 5,
      limit: 20,
      total: 0,
    });
    expect(empty.last.searchParams.get("offset")).toBe("0");
    expect(empty.prev.searchParams.get("offset")).toBe("0");
  });

  it("page requests drop a stray offset from their links", () => {
    const l = parseLink(
      apiPage(new Request("https://x.dev/api/ships?page=2&offset="), [], {
        page: 2,
        limit: 20,
        total: 50,
      }).headers.get("link"),
    );
    expect(l.next.searchParams.get("page")).toBe("3");
    expect(l.next.searchParams.has("offset")).toBe(false);
  });
});

/** Lists that query a window from Postgres. */
const DB_LISTS: [string, (r: Request) => Promise<Response>][] = [
  ["/api/characters", characters],
  ["/api/devil-fruits", devilFruits],
  ["/api/bounties", bounties],
  ["/api/ships", ships],
  ["/api/islands", islands],
  ["/api/chapters", chapters],
  ["/api/volumes", volumes],
  ["/api/episodes", episodes],
  ["/api/movies", movies],
  ["/api/arcs", arcs],
  ["/api/weapons", weapons],
  ["/api/haki", haki],
];

describe.each(DB_LISTS)("GET %s?offset=", (path, GET) => {
  it("queries the window starting at the offset and links with offset", async () => {
    respond(() => ({ data: [], count: 100 }));
    const res = await GET(
      new Request(apiUrl(path, { offset: "45", limit: "10" })),
    );
    expect(call(recorded[recorded.length - 1], "range")).toEqual([45, 54]);
    const l = parseLink(res.headers.get("link"));
    expect(l.next.searchParams.get("offset")).toBe("55");
    expect(l.next.searchParams.has("page")).toBe(false);
  });
});

/** Lists sorted in memory: the offset slices the sorted rows. */
describe.each([
  ["/api/affiliations", affiliations, "character_affiliations"],
  ["/api/races", races, "character_races"],
] as const)("GET %s?offset=", (path, GET, junction) => {
  it("slices from the offset", async () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      id: `r${String(i).padStart(2, "0")}`,
      name: { en: "Same" },
      [junction]: [{ count: 0 }],
    }));
    respond(() => ({ data: rows }));
    const res = await GET(
      new Request(apiUrl(path, { offset: "25", limit: "10" })),
    );
    const body = (await res.json()) as { id: string }[];
    expect(body.map((r) => r.id)).toEqual(["r25", "r26", "r27", "r28", "r29"]);
    expect(res.headers.get("x-total-count")).toBe("30");
  });
});
