import { describe, expect, it } from "vitest";

import {
  getAffiliationProfile,
  getAllAffiliationIds,
  getAllCharacterIds,
  getAllDevilFruitIds,
  getCharacterProfile,
  getCharacterSourceCounts,
  getCharacters,
  getCrewmates,
  getDevilFruitProfile,
  getDevilFruits,
  getIslands,
  getMostWanted,
  getRaceGuide,
  getRelatedFruits,
  getReleases,
  getShips,
  getSiteStats,
} from "@/lib/data";
import { call, calls, recorded, respond } from "../../helpers/supabase-mock";

/** Data functions used by the website pages (not the public API). */

const DB_ERROR = { code: "XX000", message: "boom" };

describe("getReleases (site catalog)", () => {
  it.each(["chapters", "volumes", "episodes", "movies"] as const)(
    "%s: newestFirst sorts by number descending",
    async (table) => {
      respond(() => ({ data: [], count: 0 }));
      await getReleases(table, { page: 1, limit: 25, newestFirst: true });
      expect(recorded[0].table).toBe(table);
      expect(calls(recorded[0], "order")).toEqual([
        ["number", { ascending: false }],
      ]);
    },
  );
  it("arcs: newestFirst reverses the anime order", async () => {
    respond(() => ({ data: [], count: 0 }));
    await getReleases("arcs", { page: 1, limit: 50, newestFirst: true });
    expect(calls(recorded[0], "order")).toEqual([
      ["episode_start", { ascending: false, nullsFirst: false }],
      ["chapter_start", { ascending: false, nullsFirst: false }],
      ["id", { ascending: true }],
    ]);
  });
});

describe("getDevilFruits (site catalog)", () => {
  it("artFirst puts fruits with their own art first and hides the sort key", async () => {
    respond(() => ({
      data: [{ id: "f1", art_rank: 0, character_devil_fruits: [] }],
      count: 1,
    }));
    const { data } = await getDevilFruits({
      page: 1,
      limit: 12,
      artFirst: true,
    });
    expect(calls(recorded[0], "order")).toEqual([
      ["art_rank", { ascending: true }],
      ["created_at", { ascending: false }],
      ["id", { ascending: true }],
    ]);
    expect(data).toEqual([{ id: "f1", users: [] }]);
  });
});

describe("getRaceGuide (site)", () => {
  it("embeds up to four members with a portrait and sorts by member count", async () => {
    respond(() => ({
      data: [
        {
          id: "r2",
          name: { en: "Oni" },
          character_races: null,
          specimens: null,
        },
        {
          id: "r1",
          name: { en: "Fish-Men" },
          character_races: [{ count: 44 }],
          specimens: [
            {
              characters: {
                id: "c1",
                name: { en: "Arlong" },
                image_url: "a.webp",
              },
            },
            { characters: null },
          ],
        },
        {
          id: "r3",
          name: { en: "Dwarves" },
          character_races: [{ count: 44 }],
          specimens: [],
        },
      ],
    }));
    const races = await getRaceGuide();
    expect(recorded[0].table).toBe("races");
    expect(calls(recorded[0], "not")).toEqual([
      ["specimens.characters.image_url", "is", null],
    ]);
    expect(calls(recorded[0], "limit")).toEqual([
      [4, { referencedTable: "specimens" }],
    ]);
    expect(races.map((r) => [r.id, r.memberCount, r.specimens.length])).toEqual(
      [
        ["r3", 44, 0],
        ["r1", 44, 1],
        ["r2", 0, 0],
      ],
    );
  });

  it("throws on errors and copes with no rows", async () => {
    respond(() => ({ data: null }));
    expect(await getRaceGuide()).toEqual([]);
    respond(() => ({ error: { code: "XX000", message: "boom" } }));
    await expect(getRaceGuide()).rejects.toBeTruthy();
  });
});

describe("getShips / getIslands (site catalog)", () => {
  it.each([
    ["ships", getShips],
    ["islands", getIslands],
  ] as const)("%s: imagesFirst puts rows with art first", async (table, fn) => {
    respond(() => ({ data: [], count: 0 }));
    await fn({ page: 1, limit: 12, imagesFirst: true });
    expect(recorded[0].table).toBe(table);
    expect(calls(recorded[0], "order")).toEqual([
      ["image_url", { ascending: true, nullsFirst: false }],
      ["created_at", { ascending: false }],
      ["id", { ascending: true }],
    ]);
  });
});

describe("getCharacters (site catalog)", () => {
  it("puts characters with a portrait first when asked", async () => {
    respond(() => ({ data: [], count: 0 }));
    await getCharacters({ page: 1, limit: 12, portraitsFirst: true });
    expect(calls(recorded[0], "order")).toEqual([
      ["image_url", { ascending: true, nullsFirst: false }],
      ["created_at", { ascending: false }],
      ["id", { ascending: true }],
    ]);
  });
});

describe("getAllCharacterIds / getAllDevilFruitIds / getAllAffiliationIds (sitemap)", () => {
  it("returns every character id, newest first", async () => {
    respond(() => ({ data: [{ id: "a", created_at: "t" }] }));
    expect(await getAllCharacterIds()).toEqual([{ id: "a", created_at: "t" }]);
    expect(call(recorded[0], "select")).toEqual(["id, created_at"]);
    expect(call(recorded[0], "limit")).toEqual([10000]);
  });

  it.each([
    ["devil_fruits", getAllDevilFruitIds],
    ["affiliations", getAllAffiliationIds],
  ] as const)("returns every %s id", async (table, fn) => {
    respond(() => ({ data: [{ id: "x" }] }));
    expect(await fn()).toEqual([{ id: "x" }]);
    expect(recorded[0].table).toBe(table);
  });

  it.each([getAllCharacterIds, getAllDevilFruitIds, getAllAffiliationIds])(
    "throws on error (%#)",
    async (fn) => {
      respond(() => ({ error: DB_ERROR }));
      await expect(fn()).rejects.toEqual(DB_ERROR);
    },
  );
});

describe("getSiteStats", () => {
  it("counts every resource table with HEAD queries", async () => {
    const counts: Record<string, number | null> = {
      characters: 1431,
      devil_fruits: 210,
      bounties: 412,
      ships: 50,
      islands: 86,
      affiliations: null,
      chapters: 1200,
      volumes: 115,
      episodes: 1180,
      movies: 15,
      arcs: 49,
      weapons: 92,
      races: 34,
    };
    respond((q) => ({ count: counts[q.table] }));
    expect(await getSiteStats()).toEqual({ ...counts, affiliations: 0 });
    for (const q of recorded)
      expect(call(q, "select")).toEqual(["*", { count: "exact", head: true }]);
  });

  it("throws if any count fails", async () => {
    respond((q) => (q.table === "ships" ? { error: DB_ERROR } : { count: 1 }));
    await expect(getSiteStats()).rejects.toEqual(DB_ERROR);
  });
});

describe("getCharacterSourceCounts", () => {
  it("counts canon rows and each non-canon source with HEAD queries", async () => {
    respond((q) => {
      const [column, value] = call(q, "eq");
      if (column === "canon") return { count: 1540 };
      return { count: value === "game" ? 300 : value === "other" ? null : 10 };
    });
    expect(await getCharacterSourceCounts()).toEqual({
      canon: 1540,
      nonCanon: 360,
      sources: {
        anime: 10,
        movie: 10,
        special: 10,
        game: 300,
        novel: 10,
        stage: 10,
        "live-action": 10,
        other: 0,
      },
    });
    for (const q of recorded)
      expect(call(q, "select")).toEqual(["id", { count: "exact", head: true }]);
  });

  it("throws if any count fails", async () => {
    respond((q) =>
      call(q, "eq")[1] === "novel" ? { error: DB_ERROR } : { count: 1 },
    );
    await expect(getCharacterSourceCounts()).rejects.toEqual(DB_ERROR);
  });
});

describe("getMostWanted", () => {
  const c = (id: string) => ({
    id,
    name: { en: id },
    image_url: `${id}.webp`,
    status: "Alive",
  });

  it("returns the highest active bounties, one per character", async () => {
    respond(() => ({
      data: [
        { amount: 5_000, characters: c("luffy") },
        { amount: 4_000, characters: c("luffy") },
        { amount: 3_000, characters: null },
        { amount: null, characters: c("ghost") },
        { amount: 2_000, characters: c("zoro") },
        { amount: 1_000, characters: c("sanji") },
      ],
    }));
    expect(await getMostWanted(2)).toEqual([
      { ...c("luffy"), amount: 5_000 },
      { ...c("zoro"), amount: 2_000 },
    ]);
    const q = recorded[0];
    expect(calls(q, "eq")).toEqual([
      ["is_active", true],
      ["characters.canon", true],
    ]);
    expect(calls(q, "not")).toEqual([
      ["amount", "is", null],
      ["characters.image_url", "is", null],
    ]);
    expect(call(q, "order")).toEqual(["amount", { ascending: false }]);
    // Over-fetches to survive duplicates.
    expect(call(q, "limit")).toEqual([6]);
  });

  it("returns fewer when there aren't enough", async () => {
    respond(() => ({ data: null }));
    expect(await getMostWanted(5)).toEqual([]);
  });

  it("throws on error", async () => {
    respond(() => ({ error: DB_ERROR }));
    await expect(getMostWanted(3)).rejects.toEqual(DB_ERROR);
  });
});

describe("profiles", () => {
  it.each([
    [
      getCharacterProfile,
      "characters",
      "character_affiliations(is_active, affiliations(id, name))",
    ],
    [
      getDevilFruitProfile,
      "devil_fruits",
      "character_devil_fruits(is_active, characters(",
    ],
    [
      getAffiliationProfile,
      "affiliations",
      "character_affiliations(is_active, characters(",
    ],
  ] as const)("%#: loads %s with its relations", async (fn, table, embed) => {
    respond(() => ({ data: { id: "p1" } }));
    expect(await fn("p1")).toEqual({ id: "p1" });
    expect(recorded[0].table).toBe(table);
    expect(String(call(recorded[0], "select")[0])).toContain(embed);
    expect(call(recorded[0], "eq")).toEqual(["id", "p1"]);
  });

  it.each([getCharacterProfile, getDevilFruitProfile, getAffiliationProfile])(
    "%#: null when missing, throws on error",
    async (fn) => {
      respond(() => ({ data: null }));
      expect(await fn("p1")).toBeNull();
      respond(() => ({ error: DB_ERROR }));
      await expect(fn("p1")).rejects.toEqual(DB_ERROR);
    },
  );
});

describe("getCrewmates", () => {
  const member = (id: string, amounts: (number | null)[]) => ({
    characters: {
      id,
      name: { en: id },
      image_url: `${id}.webp`,
      status: "Alive",
      bounties: amounts.map((amount) => ({ amount, is_active: true })),
    },
  });

  it("returns up to 8 other members, highest bounty first", async () => {
    respond(() => ({
      data: [
        member("usopp", [500]),
        member("chopper", [1000]),
        { characters: null },
        member("luffy", [3_000, 5_000]),
        member("nobounty", []),
        member("nulls", [null]),
        ...["a", "b", "c", "d", "e"].map((id) => member(id, [1])),
      ],
    }));
    const out = await getCrewmates("shp", "zoro");
    expect(out).toHaveLength(8);
    expect(out.slice(0, 3).map((c) => c.id)).toEqual([
      "luffy",
      "chopper",
      "usopp",
    ]);
    const q = recorded[0];
    expect(call(q, "eq")).toEqual(["affiliation_id", "shp"]);
    expect(call(q, "neq")).toEqual(["character_id", "zoro"]);
    expect(call(q, "limit")).toEqual([40]);
  });

  it("handles null data and throws on error", async () => {
    respond(() => ({ data: null }));
    expect(await getCrewmates("a", "b")).toEqual([]);
    respond(() => ({ error: DB_ERROR }));
    await expect(getCrewmates("a", "b")).rejects.toEqual(DB_ERROR);
  });
});

describe("getRelatedFruits", () => {
  const fruits = Array.from({ length: 6 }, (_, i) => ({ id: `f${i}` }));

  it("returns 4 other fruits of the type, rotated by the excluded id", async () => {
    respond(() => ({ data: fruits }));
    // "b".charCodeAt(0) = 98, 98 % 6 = 2 → starts at f2.
    expect((await getRelatedFruits("Zoan", "b-id")).map((f) => f.id)).toEqual([
      "f2",
      "f3",
      "f4",
      "f5",
    ]);
    const q = recorded[0];
    expect(call(q, "eq")).toEqual(["type", "Zoan"]);
    expect(call(q, "neq")).toEqual(["id", "b-id"]);
    expect(call(q, "not")).toEqual(["image_url", "is", null]);
  });

  it("wraps around and copes with no rows", async () => {
    respond(() => ({ data: fruits }));
    // "e" = 101, 101 % 6 = 5 → f5, f0, f1, f2.
    expect((await getRelatedFruits("Zoan", "e")).map((f) => f.id)).toEqual([
      "f5",
      "f0",
      "f1",
      "f2",
    ]);
    respond(() => ({ data: null }));
    expect(await getRelatedFruits("Logia", "x")).toEqual([]);
    respond(() => ({ error: DB_ERROR }));
    await expect(getRelatedFruits("Logia", "x")).rejects.toEqual(DB_ERROR);
  });
});
