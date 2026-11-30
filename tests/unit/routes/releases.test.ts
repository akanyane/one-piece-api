import { beforeEach, describe, expect, it, vi } from "vitest";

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

/** Release catalogs: listed by number, fetched by UUID or number. */
const RESOURCES: {
  table: string;
  list: (req: Request) => Promise<Response>;
  detail: Detail;
}[] = [
  { table: "chapters", list: getChapters, detail: getChapter },
  { table: "volumes", list: getVolumes, detail: getVolume },
  { table: "episodes", list: getEpisodes, detail: getEpisode },
  { table: "movies", list: getMovies, detail: getMovie },
];

const ROWS = [{ id: "row-1", number: 1 }];
const TOTAL = 1200;

describe.each(RESOURCES)("GET /api/$table", ({ table, list }) => {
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
        "*",
        { count: "exact", head: false },
      ]);
      // Release order; `number` is unique, so no id tie-breaker.
      expect(calls(query, "order")).toEqual([["number", { ascending: true }]]);
      expect(calls(query, "or")).toEqual(
        expQ === undefined ? [] : [[nameOr(expQ)]],
      );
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
      "order",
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
      "*",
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
    respond(() => ({ error: { code: "57014", message: "statement timeout" } }));
    const res = await list(new Request(apiUrl(path)));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Internal server error" });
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

describe.each(RESOURCES)("GET /api/$table/{id}", ({ table, detail }) => {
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
    expect(call(recorded[0], "select")).toEqual(["*"]);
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
});
