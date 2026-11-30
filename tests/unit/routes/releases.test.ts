import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getArc } from "@/app/api/arcs/[id]/route";
import { GET as getArcs } from "@/app/api/arcs/route";
import { GET as getChapter } from "@/app/api/chapters/[id]/route";
import { GET as getChapters } from "@/app/api/chapters/route";
import { GET as getEpisode } from "@/app/api/episodes/[id]/route";
import { GET as getEpisodes } from "@/app/api/episodes/route";
import { GET as getMovie } from "@/app/api/movies/[id]/route";
import { GET as getMovies } from "@/app/api/movies/route";
import { GET as getVolume } from "@/app/api/volumes/[id]/route";
import { GET as getVolumes } from "@/app/api/volumes/route";
import {
  expectListResponse,
  LIMIT_CASES,
  nameOr,
  PAGE_CASES,
  Q_CASES,
} from "../../helpers/cases";
import { apiUrl, combinations, label } from "../../helpers/combos";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

type Detail = (
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) => Promise<Response>;

const ARC_SELECT = "*, arc:arcs(id, number, name, type)";
const BY_NUMBER = [["number", { ascending: true }]];
const ARC_ORDER = [
  ["episode_start", { ascending: true, nullsFirst: false }],
  ["chapter_start", { ascending: true, nullsFirst: false }],
  ["id", { ascending: true }],
];

/** Release catalogs: listed in release order, fetched by UUID or number. */
const RESOURCES: {
  table: string;
  list: (req: Request) => Promise<Response>;
  detail: Detail;
  select: string;
  order: unknown[];
}[] = [
  {
    table: "chapters",
    list: getChapters,
    detail: getChapter,
    select: ARC_SELECT,
    order: BY_NUMBER,
  },
  {
    table: "volumes",
    list: getVolumes,
    detail: getVolume,
    select: "*",
    order: BY_NUMBER,
  },
  {
    table: "episodes",
    list: getEpisodes,
    detail: getEpisode,
    select: ARC_SELECT,
    order: BY_NUMBER,
  },
  {
    table: "movies",
    list: getMovies,
    detail: getMovie,
    select: "*",
    order: BY_NUMBER,
  },
  {
    table: "arcs",
    list: getArcs,
    detail: getArc,
    select: "*",
    order: ARC_ORDER,
  },
];

const ROWS = [{ id: "row-1", number: 1 }];
const TOTAL = 1200;

describe.each(RESOURCES)(
  "GET /api/$table",
  ({ table, list, select, order }) => {
    const path = `/api/${table}`;

    beforeEach(() => {
      respond(() => ({ data: ROWS, count: TOTAL }));
    });

    it.each(combinations({ page: PAGE_CASES, limit: LIMIT_CASES, q: Q_CASES }))(
      "every combination of page × limit × q: %#",
      async ({ page, limit, q }) => {
        const [rawPage, expPage] = page;
        const [rawLimit, expLimit] = limit;
        const [rawQ, expQ] = q;
        const params = { page: rawPage, limit: rawLimit, q: rawQ };
        const url = apiUrl(path, params);

        const res = await list(new Request(url));

        expect(recorded, label(params)).toHaveLength(1);
        const query = recorded[0];
        expect(query.table).toBe(table);
        expect(call(query, "select")).toEqual([
          select,
          { count: "exact", head: false },
        ]);
        expect(calls(query, "order")).toEqual(order);
        expect(calls(query, "or")).toEqual(
          expQ === undefined ? [] : [[nameOr(expQ)]],
        );
        expect(calls(query, "eq")).toEqual([]);
        expect(call(query, "range")).toEqual([
          (expPage - 1) * expLimit,
          expPage * expLimit - 1,
        ]);

        await expectListResponse(res, {
          requestUrl: url,
          page: expPage,
          limit: expLimit,
          total: TOTAL,
          body: ROWS,
        });
      },
    );

    it("accepts search and name as aliases of q", async () => {
      await list(new Request(apiUrl(path, { search: "dawn" })));
      await list(new Request(apiUrl(path, { name: "wano" })));
      expect(calls(recorded[0], "or")).toEqual([[nameOr("dawn")]]);
      expect(calls(recorded[1], "or")).toEqual([[nameOr("wano")]]);
    });

    it("ignores unknown params", async () => {
      await list(
        new Request(apiUrl(path, { sort: "high", offset: "40", foo: "bar" })),
      );
      expect(recorded[0].ops.map((o) => o.method)).toEqual([
        "select",
        ...order.map(() => "order"),
        "range",
      ]);
    });

    it("returns [] with the real total past the last page", async () => {
      respond((q) =>
        (calls(q, "select")[0][1] as { head: boolean }).head
          ? { count: 15 }
          : { error: { code: "PGRST103" } },
      );
      const url = apiUrl(path, { page: "99", q: "a" });
      const res = await list(new Request(url));
      expect(recorded).toHaveLength(2);
      expect(call(recorded[1], "select")).toEqual([
        select,
        { count: "exact", head: true },
      ]);
      expect(calls(recorded[1], "or")).toEqual([[nameOr("a")]]);
      await expectListResponse(res, {
        requestUrl: url,
        page: 99,
        limit: 20,
        total: 15,
        body: [],
      });
    });

    it("answers 400 on a data exception and 500 on other errors", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      respond(() => ({ error: { code: "22003" } }));
      expect((await list(new Request(apiUrl(path)))).status).toBe(400);
      respond(() => ({
        error: { code: "57014", message: "statement timeout" },
      }));
      const res = await list(new Request(apiUrl(path)));
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "Internal server error" });
    });
  },
);

const ARC_ID = "637dd95f-248c-42a8-9dc3-9ad4531c1801";

describe.each([
  { table: "chapters", list: getChapters },
  { table: "episodes", list: getEpisodes },
])("GET /api/$table?arc=", ({ table, list }) => {
  const path = `/api/${table}`;

  it.each([ARC_ID, ARC_ID.toUpperCase(), ` ${ARC_ID} `])(
    "filters by arc UUID %j",
    async (arc) => {
      respond(() => ({ data: ROWS, count: 1 }));
      const res = await list(new Request(apiUrl(path, { arc })));
      expect(res.status).toBe(200);
      expect(call(recorded[0], "select")).toEqual([
        ARC_SELECT,
        { count: "exact", head: false },
      ]);
      expect(calls(recorded[0], "eq")).toEqual([["arc_id", ARC_ID]]);
    },
  );

  it.each([
    ["1", 1],
    ["31", 31],
  ])(
    "filters by canon arc number %s through a filter-only join",
    async (arc, number) => {
      respond(() => ({
        data: [{ id: "c1", number: 909, arc_filter: { number } }],
        count: 1,
      }));
      const url = apiUrl(path, { arc, q: "wano" });
      const res = await list(new Request(url));
      expect(call(recorded[0], "select")).toEqual([
        `${ARC_SELECT}, arc_filter:arcs!inner(number)`,
        { count: "exact", head: false },
      ]);
      expect(calls(recorded[0], "eq")).toEqual([["arc_filter.number", number]]);
      expect(calls(recorded[0], "or")).toEqual([[nameOr("wano")]]);
      // The filter-only embed never reaches the response.
      await expectListResponse(res, {
        requestUrl: url,
        page: 1,
        limit: 20,
        total: 1,
        body: [{ id: "c1", number: 909 }],
      });
    },
  );

  it("keeps the arc filter on the count query past the last page", async () => {
    respond((q) =>
      (calls(q, "select")[0][1] as { head: boolean }).head
        ? { count: 3 }
        : { error: { code: "PGRST103" } },
    );
    await list(new Request(apiUrl(path, { arc: "31", page: "9" })));
    expect(calls(recorded[1], "eq")).toEqual([["arc_filter.number", 31]]);
  });

  it.each(["0", "01", "-1", "abc", "1.5", "1000000", "not-a-uuid"])(
    "400 for arc=%j without querying",
    async (arc) => {
      const res = await list(new Request(apiUrl(path, { arc })));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        error: "Invalid arc: expected a UUID or a canon arc number",
      });
      expect(recorded).toHaveLength(0);
    },
  );

  it.each(["", "  "])("treats a blank arc (%j) as no filter", async (arc) => {
    respond(() => ({ data: [], count: 0 }));
    await list(new Request(apiUrl(path, { arc })));
    expect(calls(recorded[0], "eq")).toEqual([]);
  });
});

describe("GET /api/arcs?type=", () => {
  it.each([
    ["canon", "canon"],
    ["filler", "filler"],
    ["CANON", "canon"],
    [" Filler ", "filler"],
  ])("type=%j filters on %s", async (type, expected) => {
    respond(() => ({ data: [], count: 0 }));
    const res = await getArcs(new Request(apiUrl("/api/arcs", { type })));
    expect(res.status).toBe(200);
    expect(calls(recorded[0], "eq")).toEqual([["type", expected]]);
  });

  it.each(["movie", "1", "canon,filler"])("400 for type=%j", async (type) => {
    const res = await getArcs(new Request(apiUrl("/api/arcs", { type })));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid type: use canon or filler",
    });
    expect(recorded).toHaveLength(0);
  });

  it("ignores arc= (only chapters and episodes take it)", async () => {
    respond(() => ({ data: [], count: 0 }));
    await getArcs(new Request(apiUrl("/api/arcs", { arc: "31" })));
    expect(calls(recorded[0], "eq")).toEqual([]);
  });
});

const UUIDS = [
  "637dd95f-248c-42a8-9dc3-9ad4531c1801",
  "637DD95F-248C-42A8-9DC3-9AD4531C1801",
];
const NUMBERS: [string, number][] = [
  ["1", 1],
  ["15", 15],
  ["1000", 1000],
  ["999999", 999_999],
];
const INVALID = [
  "0",
  "01",
  "-1",
  "+5",
  "1.5",
  "1e3",
  "1000000",
  " 7",
  "abc",
  "",
  "637dd95f-248c-42a8-9dc3-9ad4531c180",
  "1;drop",
];

const req = (table: string, id: string) =>
  new Request(
    `https://www.onepieceapi.com/api/${table}/${encodeURIComponent(id)}`,
  );
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe.each(RESOURCES)(
  "GET /api/$table/{id}",
  ({ table, detail, select }) => {
    const row = { id: "x", number: 1000, name: { en: "Title" } };

    it.each(UUIDS)("200 by UUID %s", async (id) => {
      respond(() => ({ data: row }));
      const res = await detail(req(table, id), ctx(id));
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe(
        "public, s-maxage=60, stale-while-revalidate=300",
      );
      expect(await res.json()).toEqual(row);
      expect(recorded).toHaveLength(1);
      expect(recorded[0].table).toBe(table);
      expect(call(recorded[0], "select")).toEqual([select]);
      expect(call(recorded[0], "eq")).toEqual(["id", id]);
      expect(calls(recorded[0], "maybeSingle")).toEqual([[]]);
    });

    it.each(NUMBERS)("200 by number %s", async (raw, number) => {
      respond(() => ({ data: row }));
      const res = await detail(req(table, raw), ctx(raw));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(row);
      expect(call(recorded[0], "eq")).toEqual(["number", number]);
    });

    it.each([UUIDS[0], "1000"])("404 when %s does not exist", async (id) => {
      respond(() => ({ data: null }));
      const res = await detail(req(table, id), ctx(id));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Not found" });
    });

    it.each(INVALID)("400 for %j without querying the database", async (id) => {
      const res = await detail(req(table, id), ctx(id));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Invalid id" });
      expect(recorded).toHaveLength(0);
    });

    it("400 on a data exception, 500 without internals on other errors", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      respond(() => ({ error: { code: "22P02" } }));
      expect((await detail(req(table, "1"), ctx("1"))).status).toBe(400);
      respond(() => ({ error: { code: "XX000", message: "disk on fire" } }));
      const res = await detail(req(table, "1"), ctx("1"));
      expect(res.status).toBe(500);
      expect(JSON.stringify(await res.json())).not.toContain("disk");
      expect(log).toHaveBeenCalled();
    });
  },
);
