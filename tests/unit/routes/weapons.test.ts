import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getWeapon } from "@/app/api/weapons/[id]/route";
import { GET as getWeapons } from "@/app/api/weapons/route";
import {
  expectListResponse,
  LIMIT_CASES_CORE,
  nameOr,
  PAGE_CASES_CORE,
  Q_CASES,
  WEAPON_SELECT,
} from "../../helpers/cases";
import { apiUrl, combinations, label } from "../../helpers/combos";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

const ROWS = [{ id: "w1", character_weapons: [] }];
const API_ROWS = [{ id: "w1", owners: [] }];
const TOTAL = 92;

/** [raw value, value the filter must use, or undefined for no filter]. */
const CATEGORY_CASES = [
  [undefined, undefined],
  ["", undefined],
  ["blade", "blade"],
  ["Polearm", "polearm"],
  [" PROJECTILE ", "projectile"],
  ["other", "other"],
] as const;
const GRADE_CASES = [
  [undefined, undefined],
  ["supreme", "Supreme Grade"],
  ["Supreme Grade", "Supreme Grade"],
  ["great-grade", "Great Grade"],
  ["SKILLFUL_grade", "Skillful Grade"],
  ["grade", "Grade"],
] as const;

beforeEach(() => {
  respond(() => ({ data: ROWS, count: TOTAL }));
});

describe("GET /api/weapons", () => {
  it.each(
    combinations({
      page: PAGE_CASES_CORE,
      limit: LIMIT_CASES_CORE,
      q: Q_CASES,
      category: CATEGORY_CASES,
      grade: GRADE_CASES,
    }),
  )(
    "every combination of page × limit × q × category × grade: %#",
    async ({ page, limit, q, category, grade }) => {
      const params = {
        page: page[0],
        limit: limit[0],
        q: q[0],
        category: category[0],
        grade: grade[0],
      };
      const url = apiUrl("/api/weapons", params);
      const res = await getWeapons(new Request(url));

      expect(recorded, label(params)).toHaveLength(1);
      const query = recorded[0];
      expect(query.table).toBe("weapons");
      expect(call(query, "select")).toEqual([
        WEAPON_SELECT,
        { count: "exact", head: false },
      ]);
      expect(calls(query, "order")).toEqual([
        ["grade_rank", { ascending: true }],
        ["slug", { ascending: true }],
      ]);
      expect(calls(query, "or")).toEqual(
        q[1] === undefined ? [] : [[nameOr(q[1])]],
      );
      expect(calls(query, "eq")).toEqual([
        ...(category[1] ? [["category", category[1]]] : []),
        ...(grade[1] ? [["grade", grade[1]]] : []),
      ]);
      expect(call(query, "range")).toEqual([
        (page[1] - 1) * limit[1],
        page[1] * limit[1] - 1,
      ]);
      await expectListResponse(res, {
        requestUrl: url,
        page: page[1],
        limit: limit[1],
        total: TOTAL,
        body: API_ROWS,
      });
    },
  );

  it.each([
    [
      { category: "sword" },
      "Invalid category: use blade, polearm, projectile, other",
    ],
    [
      { category: "blades" },
      "Invalid category: use blade, polearm, projectile, other",
    ],
    [
      { grade: "legendary" },
      "Invalid grade: use supreme, great, skillful or grade",
    ],
    [
      { grade: "supreme grade grade" },
      "Invalid grade: use supreme, great, skillful or grade",
    ],
    [{ grade: "1" }, "Invalid grade: use supreme, great, skillful or grade"],
  ])("400 for %j without querying", async (params, error) => {
    const res = await getWeapons(new Request(apiUrl("/api/weapons", params)));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(recorded).toHaveLength(0);
  });

  it("returns [] with the real total past the last page", async () => {
    respond((q) =>
      (calls(q, "select")[0][1] as { head: boolean }).head
        ? { count: 16 }
        : { error: { code: "PGRST103" } },
    );
    const url = apiUrl("/api/weapons", { page: "9", grade: "supreme" });
    const res = await getWeapons(new Request(url));
    expect(recorded).toHaveLength(2);
    expect(calls(recorded[1], "eq")).toEqual([["grade", "Supreme Grade"]]);
    await expectListResponse(res, {
      requestUrl: url,
      page: 9,
      limit: 20,
      total: 16,
      body: [],
    });
  });

  it("answers 400 on a data exception and 500 on other errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "22003" } }));
    expect((await getWeapons(new Request(apiUrl("/api/weapons")))).status).toBe(
      400,
    );
    respond(() => ({ error: { code: "57014", message: "timeout" } }));
    expect((await getWeapons(new Request(apiUrl("/api/weapons")))).status).toBe(
      500,
    );
  });
});

describe("GET /api/weapons/{id}", () => {
  const ID = "637dd95f-248c-42a8-9dc3-9ad4531c1801";
  const req = (id: string) =>
    new Request(
      `https://www.onepieceapi.com/api/weapons/${encodeURIComponent(id)}`,
    );
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

  it("200 with the weapon and its owners", async () => {
    respond(() => ({ data: ROWS[0] }));
    const res = await getWeapon(req(ID), ctx(ID));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(API_ROWS[0]);
    expect(call(recorded[0], "select")).toEqual([WEAPON_SELECT]);
    expect(call(recorded[0], "eq")).toEqual(["id", ID]);
  });

  it("404 when missing, 400 for a malformed id", async () => {
    respond(() => ({ data: null }));
    expect((await getWeapon(req(ID), ctx(ID))).status).toBe(404);
    const bad = await getWeapon(req("enma"), ctx("enma"));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "Invalid id" });
  });

  it("500 without leaking internals", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond(() => ({ error: { code: "XX000", message: "disk on fire" } }));
    const res = await getWeapon(req(ID), ctx(ID));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("disk");
  });
});
