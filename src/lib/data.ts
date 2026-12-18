import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { clampLimit, clampOffset, clampPage } from "@/lib/api-params";
import type { BountySort } from "@/lib/bounties-catalog-url";
import type {
  AgeBand,
  CanonFilter,
  CharacterFilters,
  CharacterSource,
} from "@/lib/characters-catalog-url";
import {
  ageRangeForBand,
  CHARACTER_SOURCES,
} from "@/lib/characters-catalog-url";
import { supabase } from "@/supabase/client";

/** Reference data (characters, devil fruits, bounties) only changes when someone runs a data pass. */
const REVALIDATE_SECONDS = 60;

/**
 * Every tag used by the caches below. An entry carries the tags of all the
 * tables it reads, so purging one resource also purges entries that embed it.
 * `/internal/revalidate` purges these on demand after a direct data fix.
 */
export const CACHE_TAGS = [
  "characters",
  "devil-fruits",
  "bounties",
  "ships",
  "islands",
  "affiliations",
  "chapters",
  "volumes",
  "episodes",
  "movies",
  "arcs",
  "weapons",
  "haki",
  "races",
] as const;
export type CacheTag = (typeof CACHE_TAGS)[number];

/** Escape `%` and `_` so user input is literal in SQL `ILIKE`. */
function escapeIlike(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

/**
 * PostgREST `or` filter: case-insensitive substring match of `q` on the
 * localized name (English, Japanese, romaji), plus any extra JSON columns.
 * `q` must already be sanitized with `parseNameQuery`.
 */
function nameFilter(q: string, columns: string[] = ["name"]): string {
  const pattern = `%${escapeIlike(q)}%`;
  return columns
    .flatMap((col) =>
      ["en", "jp", "romaji"].map((key) => `${col}->>${key}.ilike.${pattern}`),
    )
    .join(",");
}

/** PostgREST answers a page past the end with PGRST103 (416); the API treats that as an empty page. */
function isPastLastPage(error: { code?: string }): boolean {
  return error.code === "PGRST103";
}

/**
 * Every paginated list ends its ORDER BY with `id`. Many rows share a
 * `created_at` (bulk imports: 1431 characters, 102 distinct timestamps), and
 * without a unique tie-breaker Postgres may return overlapping pages.
 */
const BY_ID = { ascending: true } as const;

/** Paging params every list takes: a page, or an explicit row offset that wins. */
export type Paging = { page: number; limit: number; offset?: number };

/** First and last row (inclusive) of the requested window, clamped to safe ranges. */
function pageBounds(params: Paging) {
  const limit = clampLimit(params.limit);
  const from =
    params.offset !== undefined
      ? clampOffset(params.offset)
      : (clampPage(params.page) - 1) * limit;
  return { from, to: from + limit - 1, limit };
}

/** A junction-table embed, e.g. `{ is_active, devil_fruits: {...} }`, normalized. */
type Link<T> = { is_active: boolean | null; target: T | null };

/**
 * Flattens junction rows into `[{ ...target, is_active }]`: current links
 * first, then by English name, then id. A null `is_active` counts as current.
 */
function flattenLinks<T extends { id: string; name: unknown }>(
  links: Link<T>[],
) {
  return links
    .flatMap(({ is_active, target }) =>
      target ? [{ ...target, is_active: is_active !== false }] : [],
    )
    .sort(
      (a, b) =>
        Number(b.is_active) - Number(a.is_active) ||
        displayCharacterNameForSort(a.name).localeCompare(
          displayCharacterNameForSort(b.name),
        ) ||
        a.id.localeCompare(b.id),
    );
}

/** Characters embed their bounties, devil fruits, affiliations and weapons. */
const CHARACTER_SELECT =
  "*, bounties(*), character_devil_fruits(is_active, devil_fruits(id, name, type, sub_type, image_url)), character_affiliations(is_active, affiliations(id, name)), character_weapons(is_active, weapons(id, name, category, type, grade, image_url)), character_haki(haki), character_races(races(id, slug, name, kind))";

/** Haki kinds in their canonical order (the order `haki[]` is returned in). */
const HAKI_ORDER = ["observation", "armament", "conquerors"];

type CharacterLinks = {
  character_devil_fruits: {
    is_active: boolean | null;
    devil_fruits: {
      id: string;
      name: unknown;
      type: string | null;
      sub_type: string | null;
      image_url: string | null;
    } | null;
  }[];
  character_affiliations: {
    is_active: boolean | null;
    affiliations: { id: string; name: unknown } | null;
  }[];
  character_haki?: { haki: string }[] | null;
  character_races?:
    | {
        races: { id: string; slug: string; name: unknown; kind: string } | null;
      }[]
    | null;
  character_weapons: {
    is_active: boolean | null;
    weapons: {
      id: string;
      name: unknown;
      category: string;
      type: string | null;
      grade: string | null;
      image_url: string | null;
    } | null;
  }[];
};

/** API shape: junction embeds become `devil_fruits[]`, `affiliations[]` and `weapons[]`. */
function toApiCharacter<R extends CharacterLinks>(row: R) {
  const {
    character_devil_fruits,
    character_affiliations,
    character_weapons,
    character_haki,
    character_races,
    // Filter-only embeds (see characterSelect); never part of the response.
    aff_filter: _aff,
    fruit_filter: _fruit,
    haki_filter: _haki,
    race_filter: _race,
    ...rest
  } = row as R & {
    aff_filter?: unknown;
    fruit_filter?: unknown;
    haki_filter?: unknown;
    race_filter?: unknown;
  };
  return {
    ...rest,
    devil_fruits: flattenLinks(
      (character_devil_fruits ?? []).map((l) => ({
        is_active: l.is_active,
        target: l.devil_fruits,
      })),
    ),
    affiliations: flattenLinks(
      (character_affiliations ?? []).map((l) => ({
        is_active: l.is_active,
        target: l.affiliations,
      })),
    ),
    weapons: flattenLinks(
      (character_weapons ?? []).map((l) => ({
        is_active: l.is_active,
        target: l.weapons,
      })),
    ),
    haki: (character_haki ?? [])
      .map((h) => h.haki)
      .sort((a, b) => HAKI_ORDER.indexOf(a) - HAKI_ORDER.indexOf(b)),
    races: (character_races ?? [])
      .flatMap((l) => (l.races ? [l.races] : []))
      .sort((a, b) => a.slug.localeCompare(b.slug)),
  };
}

/** A character as embedded in a devil fruit (`users`) or affiliation (`members`). */
type CharacterRef = {
  id: string;
  name: unknown;
  image_url: string | null;
  status: string;
};
type CharacterLink = {
  is_active: boolean | null;
  characters: CharacterRef | null;
};

function characterLinks(links: CharacterLink[] | null | undefined) {
  return flattenLinks(
    (links ?? []).map((l) => ({
      is_active: l.is_active,
      target: l.characters,
    })),
  );
}

/** Devil fruits embed the characters who ate them. */
const DEVIL_FRUIT_SELECT =
  "*, character_devil_fruits(is_active, characters(id, name, image_url, status))";

/** API shape: `users[]` (current first); `art_rank` is a site sort key only. */
function toApiDevilFruit<
  R extends { character_devil_fruits: CharacterLink[]; art_rank?: number },
>(row: R) {
  const { character_devil_fruits, art_rank: _art, ...rest } = row;
  return { ...rest, users: characterLinks(character_devil_fruits) };
}

type PageResult<T> = {
  data: T[] | null;
  error: PostgrestError | null;
  count: number | null;
};

/**
 * Runs one page of a filtered list query and returns its rows plus the total
 * row count. A page past the end comes back from PostgREST as an error with
 * no count, so the same filters are re-run as a count-only (HEAD) query.
 */
async function pageWithTotal<T>(
  pageQuery: PromiseLike<PageResult<T>>,
  countOnly: () => PromiseLike<{
    error: PostgrestError | null;
    count: number | null;
  }>,
): Promise<{ data: T[]; count: number }> {
  const { data, error, count } = await pageQuery;
  if (!error) return { data: data ?? [], count: count ?? 0 };
  if (!isPastLastPage(error)) throw error;
  const head = await countOnly();
  if (head.error) throw head.error;
  return { data: [], count: head.count ?? 0 };
}

export type GetCharactersParams = CharacterFilters &
  Paging & {
    q?: string;
    ageBand?: AgeBand;
    /** Site catalog only: characters with a portrait first (the public API keeps newest-first). */
    portraitsFirst?: boolean;
  };

/**
 * CHARACTER_SELECT plus aliased copies of the junction tables, used only to
 * filter. Filtering the real embeds would also trim the `affiliations` and
 * `devil_fruits` arrays in the response, so they stay untouched.
 */
function characterSelect(p: CharacterFilters): typeof CHARACTER_SELECT {
  let select: string = CHARACTER_SELECT;
  if (p.affiliation) {
    select += ", aff_filter:character_affiliations!inner(affiliation_id)";
  }
  if (p.devilFruit || p.hasDevilFruit === true) {
    select += ", fruit_filter:character_devil_fruits!inner(devil_fruit_id)";
  } else if (p.hasDevilFruit === false) {
    // Left join + "is null" below = characters with no current fruit.
    select += ", fruit_filter:character_devil_fruits(devil_fruit_id)";
  }
  if (p.haki) select += ", haki_filter:character_haki!inner(haki)";
  if (p.race) select += ", race_filter:character_races!inner(race)";
  // Typed as the base select: the extra embeds are stripped by toApiCharacter.
  return select as typeof CHARACTER_SELECT;
}

/**
 * Debut window for `debutArc`: the arc's chapter range (characters by
 * first_chapter), or its episode range for anime-only filler arcs (by
 * first_episode). `null` when the arc doesn't exist; an open end means the
 * arc is still running.
 */
async function debutWindow(arc: NonNullable<CharacterFilters["debutArc"]>) {
  const row = (await fetchRelease("arcs", arc)) as {
    chapter_start: number | null;
    chapter_end: number | null;
    episode_start: number | null;
    episode_end: number | null;
  } | null;
  if (!row) return null;
  return row.chapter_start !== null
    ? {
        column: "first_chapter" as const,
        from: row.chapter_start,
        to: row.chapter_end,
      }
    : {
        column: "first_episode" as const,
        from: row.episode_start ?? 0,
        to: row.episode_end,
      };
}

async function fetchCharacters(params: GetCharactersParams) {
  const { from, to } = pageBounds(params);
  const debut = params.debutArc
    ? await debutWindow(params.debutArc)
    : undefined;
  // An arc that doesn't exist has no debuts.
  if (debut === null) return { data: [], count: 0 };

  // Built twice: once for the page, once as a count-only query when the
  // page is past the end (see pageWithTotal).
  const build = (head = false) => {
    let query = supabase
      .from("characters")
      .select(characterSelect(params), { count: "exact", head });
    if (params.portraitsFirst) {
      // PostgREST can't order by "is null", so sort by the URL itself with nulls
      // last — portraits come first, roughly alphabetical by file slug.
      query = query.order("image_url", { ascending: true, nullsFirst: false });
    }
    query = query.order("created_at", { ascending: false }).order("id", BY_ID);

    if (params.q) query = query.or(nameFilter(params.q));

    const { min, max } = ageRangeForBand(params.ageBand ?? "all");
    if (min !== null) query = query.gte("age", min);
    if (max !== null) query = query.lte("age", max);

    if (params.status) query = query.eq("status", params.status);
    if (params.affiliation) {
      query = query
        .eq("aff_filter.affiliation_id", params.affiliation)
        .eq("aff_filter.is_active", true);
    }
    if (params.devilFruit) {
      query = query.eq("fruit_filter.devil_fruit_id", params.devilFruit);
    }
    if (params.devilFruit || params.hasDevilFruit !== undefined) {
      query = query.eq("fruit_filter.is_active", true);
    }
    if (params.hasDevilFruit === false && !params.devilFruit) {
      query = query.is("fruit_filter", null);
    }
    if (params.haki) query = query.eq("haki_filter.haki", params.haki);
    if (params.race) query = query.eq("race_filter.race", params.race);
    if (debut) {
      query = query.gte(debut.column, debut.from);
      if (debut.to !== null) query = query.lte(debut.column, debut.to);
    }
    // Canon only unless asked otherwise (non-canon: movies, filler, games…).
    const canon = params.source ? false : (params.canon ?? true);
    if (canon !== "all") query = query.eq("canon", canon);
    if (params.source) query = query.eq("source", params.source);
    return query;
  };

  const { data, count } = await pageWithTotal(build().range(from, to), () =>
    build(true),
  );
  return { data: data.map(toApiCharacter), count };
}

/** Cached character list. Revalidates every {@link REVALIDATE_SECONDS}s or on-demand via `revalidateTag("characters")`. */
export const getCharacters = unstable_cache(
  fetchCharacters,
  ["characters-list"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [
      "characters",
      "bounties",
      "devil-fruits",
      "affiliations",
      "weapons",
      "arcs",
      "haki",
      "races",
    ],
  },
);

async function fetchCharacterById(id: string) {
  const { data, error } = await supabase
    .from("characters")
    .select(CHARACTER_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? toApiCharacter(data) : null;
}

/** Cached single-character lookup, keyed by id. */
export const getCharacterById = unstable_cache(
  fetchCharacterById,
  ["character-by-id"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [
      "characters",
      "bounties",
      "devil-fruits",
      "affiliations",
      "weapons",
      "arcs",
      "haki",
      "races",
    ],
  },
);

export type GetDevilFruitsParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  /** Site catalog only: fruits with their own art before generic stand-ins. */
  artFirst?: boolean;
  /** Omitted or `true`: canon fruits only; `false`: non-canon only; `all`: both. */
  canon?: CanonFilter;
};

async function fetchDevilFruits(params: GetDevilFruitsParams) {
  const { from, to } = pageBounds(params);

  // Built twice: once for the page, once as a count-only query when the
  // page is past the end (see pageWithTotal).
  const build = (head = false) => {
    let query = supabase
      .from("devil_fruits")
      .select(DEVIL_FRUIT_SELECT, { count: "exact", head });
    if (params.artFirst) query = query.order("art_rank", { ascending: true });
    query = query.order("created_at", { ascending: false }).order("id", BY_ID);
    // Zoan models are searchable too, e.g. "nika" finds Hito Hito no Mi, Model: Nika.
    if (params.q) query = query.or(nameFilter(params.q, ["name", "model"]));
    const canon = params.canon ?? true;
    if (canon !== "all") query = query.eq("canon", canon);
    return query;
  };

  const { data, count } = await pageWithTotal(build().range(from, to), () =>
    build(true),
  );
  return { data: data.map(toApiDevilFruit), count };
}

/** Cached devil fruit list. */
export const getDevilFruits = unstable_cache(
  fetchDevilFruits,
  ["devil-fruits-list"],
  { revalidate: REVALIDATE_SECONDS, tags: ["devil-fruits", "characters"] },
);

async function fetchDevilFruitById(id: string) {
  const { data, error } = await supabase
    .from("devil_fruits")
    .select(DEVIL_FRUIT_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? toApiDevilFruit(data) : null;
}

/** Cached single devil fruit, same shape as a list item (with `users`). */
export const getDevilFruitById = unstable_cache(
  fetchDevilFruitById,
  ["devil-fruit-by-id"],
  { revalidate: REVALIDATE_SECONDS, tags: ["devil-fruits", "characters"] },
);

export type GetBountiesParams = {
  page: number;
  limit: number;
  offset?: number;
  isActive?: boolean;
  sort: BountySort;
  /** Matches the bounty holder's name. */
  q?: string;
  /** By holder. Omitted or `true`: canon characters only; `false`: non-canon only; `all`: both. */
  canon?: CanonFilter;
};

async function fetchBounties(params: GetBountiesParams) {
  const { from, to } = pageBounds(params);
  const canon = params.canon ?? true;

  // Built twice: once for the page, once as a count-only query when the
  // page is past the end (see pageWithTotal).
  const build = (head = false) => {
    const plain = () =>
      supabase
        .from("bounties")
        .select("*, characters(name, image_url, status)", {
          count: "exact",
          head,
        });
    // Filtering by the holder needs an inner join, so that it drops the
    // non-matching bounties instead of nulling `characters`.
    // Same row shape, so the cast only papers over the select-string typing.
    let query =
      params.q || canon !== "all"
        ? (supabase
            .from("bounties")
            .select("*, characters!inner(name, image_url, status)", {
              count: "exact",
              head,
            }) as unknown as ReturnType<typeof plain>)
        : plain();

    if (params.q) {
      query = query.or(nameFilter(params.q), { referencedTable: "characters" });
    }
    if (canon !== "all") query = query.eq("characters.canon", canon);
    if (params.isActive !== undefined) {
      query = query.eq("is_active", params.isActive);
    }

    if (params.sort === "high") {
      // Postgres sorts NULLs first in DESC order; an unknown amount isn't "high".
      query = query
        .order("amount", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
    } else if (params.sort === "low") {
      query = query
        .order("amount", { ascending: true })
        .order("created_at", { ascending: false });
    } else {
      query = query.order("created_at", { ascending: false });
    }
    return query.order("id", BY_ID);
  };

  return pageWithTotal(build().range(from, to), () => build(true));
}

/** Cached bounty list. */
export const getBounties = unstable_cache(fetchBounties, ["bounties-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["bounties", "characters"],
});

async function fetchBountyById(id: string) {
  const { data, error } = await supabase
    .from("bounties")
    .select("*, characters(name, image_url, status)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Cached single bounty, same shape as a list item. */
export const getBountyById = unstable_cache(fetchBountyById, ["bounty-by-id"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["bounties", "characters"],
});

export type GetShipsParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  /** Site catalog only: rows with art first (the public API keeps newest-first). */
  imagesFirst?: boolean;
};

async function fetchShips(params: GetShipsParams) {
  const { from, to } = pageBounds(params);

  // Built twice: once for the page, once as a count-only query when the
  // page is past the end (see pageWithTotal).
  const build = (head = false) => {
    let query = supabase.from("ships").select("*", { count: "exact", head });
    if (params.imagesFirst) {
      query = query.order("image_url", { ascending: true, nullsFirst: false });
    }
    query = query.order("created_at", { ascending: false }).order("id", BY_ID);
    if (params.q) query = query.or(nameFilter(params.q));
    return query;
  };

  return pageWithTotal(build().range(from, to), () => build(true));
}

/** Cached ship list. */
export const getShips = unstable_cache(fetchShips, ["ships-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["ships"],
});

async function fetchShipById(id: string) {
  const { data, error } = await supabase
    .from("ships")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Cached single ship, same shape as a list item. */
export const getShipById = unstable_cache(fetchShipById, ["ship-by-id"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["ships"],
});

export type GetIslandsParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  /** Site catalog only: rows with art first (the public API keeps newest-first). */
  imagesFirst?: boolean;
};

async function fetchIslands(params: GetIslandsParams) {
  const { from, to } = pageBounds(params);

  // Built twice: once for the page, once as a count-only query when the
  // page is past the end (see pageWithTotal).
  const build = (head = false) => {
    let query = supabase.from("islands").select("*", { count: "exact", head });
    if (params.imagesFirst) {
      query = query.order("image_url", { ascending: true, nullsFirst: false });
    }
    query = query.order("created_at", { ascending: false }).order("id", BY_ID);
    if (params.q) query = query.or(nameFilter(params.q));
    return query;
  };

  return pageWithTotal(build().range(from, to), () => build(true));
}

/** Cached island list. */
export const getIslands = unstable_cache(fetchIslands, ["islands-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["islands"],
});

async function fetchIslandById(id: string) {
  const { data, error } = await supabase
    .from("islands")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Cached single island, same shape as a list item. */
export const getIslandById = unstable_cache(fetchIslandById, ["island-by-id"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["islands"],
});

/**
 * Release catalogs keyed by their official number (chapter 1, episode 1, …),
 * plus story arcs (canon arcs are numbered in story order; filler arcs have
 * no number).
 */
export const RELEASE_TABLES = [
  "chapters",
  "volumes",
  "episodes",
  "movies",
  "arcs",
] as const;
export type ReleaseTable = (typeof RELEASE_TABLES)[number];

/** Chapters and episodes belong to an arc and embed it as `arc`. */
const IN_ARC = new Set<ReleaseTable>(["chapters", "episodes"]);
const ARC_EMBED = "arc:arcs(id, number, name, type)";

/**
 * The release queries pick their table and select at runtime, which the
 * generated types can't follow (they'd intersect five tables' columns). Rows
 * are passed through unchanged, so these use the untyped client.
 */
const releaseDb = supabase as unknown as SupabaseClient;

export type ArcRef = { id: string } | { number: number };

export type GetReleasesParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  /** Chapters and episodes: only those in this arc. */
  arc?: ArcRef;
  /** Arcs: only canon or only filler arcs. */
  type?: "canon" | "filler";
  /** Site catalog only: highest number first (the public API keeps release order). */
  newestFirst?: boolean;
};

/**
 * `*` plus the embedded arc. Filtering by arc *number* adds an inner-joined,
 * filter-only copy (`arc_filter`), so rows without an arc still list when
 * there is no filter; it is stripped from the response.
 */
function releaseSelect(table: ReleaseTable, arc?: ArcRef): string {
  if (!IN_ARC.has(table)) return "*";
  return arc && "number" in arc
    ? `*, ${ARC_EMBED}, arc_filter:arcs!inner(number)`
    : `*, ${ARC_EMBED}`;
}

type ReleaseRow = Record<string, unknown>;

function withoutArcFilter(row: ReleaseRow): ReleaseRow {
  if (!("arc_filter" in row)) return row;
  const { arc_filter: _filter, ...rest } = row;
  return rest;
}

async function fetchReleases(table: ReleaseTable, params: GetReleasesParams) {
  const { from, to } = pageBounds(params);
  const ascending = !params.newestFirst;

  const build = (head = false) => {
    let query = releaseDb
      .from(table)
      .select<string, ReleaseRow>(releaseSelect(table, params.arc), {
        count: "exact",
        head,
      });
    // Arcs in anime order, which interleaves filler arcs with canon ones;
    // every other table by its unique number (no tie-breaker needed).
    query =
      table === "arcs"
        ? query
            .order("episode_start", { ascending, nullsFirst: false })
            .order("chapter_start", { ascending, nullsFirst: false })
            .order("id", BY_ID)
        : query.order("number", { ascending });
    if (params.q) query = query.or(nameFilter(params.q));
    if (params.arc) {
      query =
        "id" in params.arc
          ? query.eq("arc_id", params.arc.id)
          : query.eq("arc_filter.number", params.arc.number);
    }
    if (params.type) query = query.eq("type", params.type);
    return query;
  };

  const result = await pageWithTotal(build().range(from, to), () =>
    build(true),
  );
  return {
    ...result,
    data: result.data.map(withoutArcFilter),
  };
}

export type ReleaseKey = { id: string } | { number: number };

async function fetchRelease(table: ReleaseTable, key: ReleaseKey) {
  const query = releaseDb
    .from(table)
    .select<string, ReleaseRow>(releaseSelect(table));
  const { data, error } = await ("id" in key
    ? query.eq("id", key.id)
    : query.eq("number", key.number)
  ).maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * One cache pair per table, so purging `chapters` leaves episodes alone.
 * Chapters and episodes embed their arc, so they also carry the `arcs` tag.
 */
const releaseCaches = Object.fromEntries(
  RELEASE_TABLES.map((table) => {
    const tags = IN_ARC.has(table) ? [table, "arcs"] : [table];
    return [
      table,
      {
        list: unstable_cache(
          (params: GetReleasesParams) => fetchReleases(table, params),
          [`${table}-list`],
          { revalidate: REVALIDATE_SECONDS, tags },
        ),
        one: unstable_cache(
          (key: ReleaseKey) => fetchRelease(table, key),
          [`${table}-by-key`],
          { revalidate: REVALIDATE_SECONDS, tags },
        ),
      },
    ];
  }),
) as Record<
  ReleaseTable,
  {
    list: (params: GetReleasesParams) => ReturnType<typeof fetchReleases>;
    one: (key: ReleaseKey) => ReturnType<typeof fetchRelease>;
  }
>;

/** Cached release list (chapters, volumes, episodes, movies or arcs), in release order. */
export function getReleases(table: ReleaseTable, params: GetReleasesParams) {
  return releaseCaches[table].list(params);
}

/** Cached single release by UUID or by its number, same shape as a list item. */
export function getRelease(table: ReleaseTable, key: ReleaseKey) {
  return releaseCaches[table].one(key);
}

export const WEAPON_CATEGORIES = [
  "blade",
  "polearm",
  "projectile",
  "other",
] as const;
export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];
export const WEAPON_GRADES = [
  "Supreme Grade",
  "Great Grade",
  "Skillful Grade",
  "Grade",
] as const;
export type WeaponGrade = (typeof WEAPON_GRADES)[number];

export type GetWeaponsParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  category?: WeaponCategory;
  grade?: WeaponGrade;
};

/** Weapons embed who wields (or wielded) them. */
const WEAPON_SELECT =
  "*, character_weapons(is_active, characters(id, name, image_url, status))";

/** API shape: `owners[]` (current first); `grade_rank` is a sort key only. */
function toApiWeapon<
  R extends { character_weapons: CharacterLink[]; grade_rank?: number },
>(row: R) {
  const { character_weapons, grade_rank: _rank, ...rest } = row;
  return { ...rest, owners: characterLinks(character_weapons) };
}

async function fetchWeapons(params: GetWeaponsParams) {
  const { from, to } = pageBounds(params);

  // Graded blades first (Supreme Grade → Grade), then the rest, by name.
  const build = (head = false) => {
    let query = supabase
      .from("weapons")
      .select(WEAPON_SELECT, { count: "exact", head })
      .order("grade_rank", { ascending: true })
      .order("slug", { ascending: true });
    if (params.q) query = query.or(nameFilter(params.q));
    if (params.category) query = query.eq("category", params.category);
    if (params.grade) query = query.eq("grade", params.grade);
    return query;
  };

  const { data, count } = await pageWithTotal(build().range(from, to), () =>
    build(true),
  );
  return { data: data.map(toApiWeapon), count };
}

/** Cached weapon list, best grades first. */
export const getWeapons = unstable_cache(fetchWeapons, ["weapons-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["weapons", "characters"],
});

async function fetchWeaponById(id: string) {
  const { data, error } = await supabase
    .from("weapons")
    .select(WEAPON_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? toApiWeapon(data) : null;
}

/** Cached single weapon, same shape as a list item (with `owners`). */
export const getWeaponById = unstable_cache(fetchWeaponById, ["weapon-by-id"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["weapons", "characters"],
});

export type GetHakiParams = Paging & { q?: string };

/** API shape: the junction count becomes `userCount`. */
function withUserCount<
  T extends { character_haki: { count: number }[] | null },
>(row: T) {
  const { character_haki, ...rest } = row;
  return { ...rest, userCount: character_haki?.[0]?.count ?? 0 };
}

async function fetchHaki(params: GetHakiParams) {
  const { from, to } = pageBounds(params);
  const build = (head = false) => {
    let query = supabase
      .from("haki")
      .select("*, character_haki(count)", { count: "exact", head })
      .order("sort", { ascending: true });
    if (params.q) query = query.or(nameFilter(params.q));
    return query;
  };
  const { data, count } = await pageWithTotal(build().range(from, to), () =>
    build(true),
  );
  return { data: data.map(withUserCount), count };
}

/** Cached haki list (three kinds), with how many characters can use each. */
export const getHaki = unstable_cache(fetchHaki, ["haki-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["haki", "characters"],
});

async function fetchHakiBySlug(slug: string) {
  const { data, error } = await supabase
    .from("haki")
    .select("*, character_haki(characters(id, name, image_url, status))")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { character_haki, ...rest } = data;
  const users = (character_haki ?? [])
    .flatMap((l) => (l.characters ? [l.characters] : []))
    .sort(
      (a, b) =>
        displayCharacterNameForSort(a.name).localeCompare(
          displayCharacterNameForSort(b.name),
        ) || a.id.localeCompare(b.id),
    );
  return { ...rest, userCount: users.length, users };
}

/** Cached haki kind by slug, with every character who can use it. */
export const getHakiBySlug = unstable_cache(fetchHakiBySlug, ["haki-by-slug"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["haki", "characters"],
});

export type GetRacesParams = {
  page: number;
  limit: number;
  offset?: number;
  q?: string;
  kind?: "natural" | "artificial";
};

const RACE_WITH_COUNT = "*, character_races(count)";

/** API shape: the junction count becomes `memberCount`. */
function withRaceMemberCount<
  T extends { character_races: { count: number }[] | null },
>(row: T) {
  const { character_races, ...rest } = row;
  return { ...rest, memberCount: character_races?.[0]?.count ?? 0 };
}

async function fetchRaces(params: GetRacesParams) {
  const { from, limit } = pageBounds(params);
  // A small, fixed table: load every row with its member count and sort the
  // most populous first in memory (PostgREST can't order by an embed count).
  let query = supabase.from("races").select(RACE_WITH_COUNT);
  if (params.q) query = query.or(nameFilter(params.q));
  if (params.kind) query = query.eq("kind", params.kind);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []).map(withRaceMemberCount);
  rows.sort(
    (a, b) =>
      b.memberCount - a.memberCount ||
      displayCharacterNameForSort(a.name).localeCompare(
        displayCharacterNameForSort(b.name),
      ) ||
      a.id.localeCompare(b.id),
  );
  return { data: rows.slice(from, from + limit), count: rows.length };
}

/** Cached race list, most populous first. */
export const getRaces = unstable_cache(fetchRaces, ["races-list"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["races", "characters"],
});

async function fetchRace(key: { id: string } | { slug: string }) {
  const query = supabase.from("races").select(RACE_WITH_COUNT);
  const { data, error } = await ("id" in key
    ? query.eq("id", key.id)
    : query.eq("slug", key.slug)
  ).maybeSingle();
  if (error) throw error;
  return data ? withRaceMemberCount(data) : null;
}

/** Cached single race by UUID or slug, same shape as a list item. */
export const getRace = unstable_cache(fetchRace, ["race-by-key"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["races", "characters"],
});

async function fetchRaceGuide() {
  // Every race with its member count and up to four members who have a
  // portrait ("specimens"), filtered and limited inside the embed so the
  // ~1,000 humans never leave the database.
  const { data, error } = await supabase
    .from("races")
    .select(
      "*, character_races(count), specimens:character_races(characters!inner(id, name, image_url))",
    )
    .not("specimens.characters.image_url", "is", null)
    .limit(4, { referencedTable: "specimens" });
  if (error) throw error;
  return (data ?? [])
    .map(({ specimens, ...row }) => ({
      ...withRaceMemberCount(row),
      specimens: (specimens ?? []).flatMap((s) =>
        s.characters ? [s.characters] : [],
      ),
    }))
    .sort(
      (a, b) =>
        b.memberCount - a.memberCount ||
        displayCharacterNameForSort(a.name).localeCompare(
          displayCharacterNameForSort(b.name),
        ),
    );
}

/** Site only: every race, most populous first, with a few member portraits. */
export const getRaceGuide = unstable_cache(fetchRaceGuide, ["race-guide"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["races", "characters"],
});

export type GetAffiliationsParams = Paging & { q?: string };

const AFFILIATION_WITH_COUNT = "*, character_affiliations(count)";

/** Flattens PostgREST's `character_affiliations: [{ count }]` into `memberCount`. */
function withMemberCount<
  T extends { character_affiliations: { count: number }[] | null },
>(row: T) {
  const { character_affiliations, ...rest } = row;
  return { ...rest, memberCount: character_affiliations?.[0]?.count ?? 0 };
}

async function fetchAffiliations(params: GetAffiliationsParams) {
  const { from, limit } = pageBounds(params);

  // affiliations carries no image/recency signal of its own; pull every row
  // (small, fixed-size table) with a member count and sort the biggest
  // factions first, then paginate in memory.
  let query = supabase.from("affiliations").select(AFFILIATION_WITH_COUNT);
  if (params.q) query = query.or(nameFilter(params.q));
  const { data, error } = await query;
  if (error) throw error;

  const withCounts = (data ?? []).map(withMemberCount);
  withCounts.sort(
    (a, b) =>
      b.memberCount - a.memberCount ||
      displayCharacterNameForSort(a.name).localeCompare(
        displayCharacterNameForSort(b.name),
      ) ||
      a.id.localeCompare(b.id),
  );

  const count = withCounts.length;
  return { data: withCounts.slice(from, from + limit), count };
}

function displayCharacterNameForSort(name: unknown): string {
  if (!name || typeof name !== "object") return "";
  const en = (name as Record<string, unknown>).en;
  return typeof en === "string" ? en : "";
}

/** Cached affiliation list, biggest factions first. */
export const getAffiliations = unstable_cache(
  fetchAffiliations,
  ["affiliations-list"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: ["affiliations", "characters"],
  },
);

async function fetchAffiliationById(id: string) {
  const { data, error } = await supabase
    .from("affiliations")
    .select(
      "*, character_affiliations(is_active, characters(id, name, image_url, status))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { character_affiliations, ...rest } = data;
  const members = characterLinks(character_affiliations);
  return { ...rest, memberCount: members.length, members };
}

/** Cached single affiliation: the list item fields plus every member. */
export const getAffiliationById = unstable_cache(
  fetchAffiliationById,
  ["affiliation-by-id"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: ["affiliations", "characters"],
  },
);

async function fetchAllCharacterIds() {
  const { data, error } = await supabase
    .from("characters")
    .select("id, created_at")
    .order("created_at", { ascending: false })
    .limit(10000);
  if (error) throw error;
  return data;
}

async function fetchCharacterSourceCounts() {
  const count = async (column: "canon" | "source", value: boolean | string) => {
    const { count, error } = await supabase
      .from("characters")
      .select("id", { count: "exact", head: true })
      .eq(column, value);
    if (error) throw error;
    return count ?? 0;
  };
  const [canon, ...bySource] = await Promise.all([
    count("canon", true),
    ...CHARACTER_SOURCES.map((source) => count("source", source)),
  ]);
  const sources = Object.fromEntries(
    CHARACTER_SOURCES.map((source, i) => [source, bySource[i]]),
  ) as Record<CharacterSource, number>;
  const nonCanon = bySource.reduce((sum, n) => sum + n, 0);
  return { canon, nonCanon, sources };
}

/** Canon and non-canon totals, and non-canon per source, for the catalog filter. */
export const getCharacterSourceCounts = unstable_cache(
  fetchCharacterSourceCounts,
  ["character-source-counts"],
  { revalidate: REVALIDATE_SECONDS, tags: ["characters"] },
);

/** Every character id + created_at, for the sitemap. Not paginated -- this is the full set. */
export const getAllCharacterIds = unstable_cache(
  fetchAllCharacterIds,
  ["characters-all-ids"],
  { revalidate: REVALIDATE_SECONDS, tags: ["characters"] },
);

async function fetchSiteStats() {
  const tables = [
    "characters",
    "devil_fruits",
    "bounties",
    "ships",
    "islands",
    "affiliations",
    ...RELEASE_TABLES,
    "weapons",
    "races",
  ] as const;
  const counts = await Promise.all(
    tables.map(async (table) => {
      const { count, error } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true });
      if (error) throw error;
      return [table, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<(typeof tables)[number], number>;
}

/** Row counts per resource, for the homepage stats strip. */
export const getSiteStats = unstable_cache(fetchSiteStats, ["site-stats"], {
  revalidate: REVALIDATE_SECONDS,
  tags: [
    "characters",
    "devil-fruits",
    "bounties",
    "ships",
    "islands",
    "affiliations",
    ...RELEASE_TABLES,
    "weapons",
    "races",
  ],
});

async function fetchMostWanted(limit: number) {
  // Over-fetch: a character can hold several active bounties, and some have no portrait.
  const { data, error } = await supabase
    .from("bounties")
    .select("amount, characters!inner(id, name, image_url, status)")
    .eq("is_active", true)
    .eq("characters.canon", true)
    .not("amount", "is", null)
    .not("characters.image_url", "is", null)
    .order("amount", { ascending: false })
    .limit(limit * 3);
  if (error) throw error;

  const seen = new Set<string>();
  const out: {
    id: string;
    name: unknown;
    image_url: string | null;
    status: string;
    amount: number;
  }[] = [];
  for (const row of data ?? []) {
    const c = row.characters;
    if (!c || seen.has(c.id) || row.amount == null) continue;
    seen.add(c.id);
    out.push({ ...c, amount: row.amount });
    if (out.length === limit) break;
  }
  return out;
}

/** Highest active canon bounties with a portrait, one per character — the homepage marquee. */
export const getMostWanted = unstable_cache(fetchMostWanted, ["most-wanted"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["bounties", "characters"],
});

async function fetchCharacterProfile(id: string) {
  const { data, error } = await supabase
    .from("characters")
    .select(
      "*, bounties(*), character_affiliations(is_active, affiliations(id, name)), character_devil_fruits(is_active, devil_fruits(id, name, type, sub_type, image_url)), character_weapons(is_active, weapons(id, name, category, type, grade, image_url)), character_haki(haki), character_races(races(slug, name, kind))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Character + bounties + affiliations + devil fruits, for the profile page (the public API keeps its own shape). */
export const getCharacterProfile = unstable_cache(
  fetchCharacterProfile,
  ["character-profile"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [
      "characters",
      "bounties",
      "devil-fruits",
      "affiliations",
      "weapons",
      "arcs",
      "haki",
      "races",
    ],
  },
);

async function fetchCrewmates(affiliationId: string, excludeId: string) {
  const { data, error } = await supabase
    .from("character_affiliations")
    .select(
      "characters!inner(id, name, image_url, status, bounties(amount, is_active))",
    )
    .eq("affiliation_id", affiliationId)
    .neq("character_id", excludeId)
    .not("characters.image_url", "is", null)
    .limit(40);
  if (error) throw error;
  const rows = (data ?? []).flatMap((r) =>
    r.characters ? [r.characters] : [],
  );
  // Best-known faces first: highest bounty leads.
  const top = (c: (typeof rows)[number]) =>
    Math.max(0, ...(c.bounties ?? []).map((b) => b.amount ?? 0));
  return rows.sort((a, b) => top(b) - top(a)).slice(0, 8);
}

/** Other members of an affiliation (with portraits), highest bounty first. */
export const getCrewmates = unstable_cache(fetchCrewmates, ["crewmates"], {
  revalidate: REVALIDATE_SECONDS,
  tags: ["characters"],
});

const MEMBER_FIELDS =
  "is_active, characters(id, name, image_url, status, bounties(amount, is_active))";

async function fetchDevilFruitProfile(id: string) {
  const { data, error } = await supabase
    .from("devil_fruits")
    .select(`*, character_devil_fruits(${MEMBER_FIELDS})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Devil fruit + every character who has eaten it (current and former). */
export const getDevilFruitProfile = unstable_cache(
  fetchDevilFruitProfile,
  ["devil-fruit-profile"],
  { revalidate: REVALIDATE_SECONDS, tags: ["devil-fruits", "characters"] },
);

async function fetchAffiliationProfile(id: string) {
  const { data, error } = await supabase
    .from("affiliations")
    .select(`*, character_affiliations(${MEMBER_FIELDS})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Affiliation + its members (current and former). */
export const getAffiliationProfile = unstable_cache(
  fetchAffiliationProfile,
  ["affiliation-profile"],
  { revalidate: REVALIDATE_SECONDS, tags: ["affiliations", "characters"] },
);

async function fetchAllIds(table: "devil_fruits" | "affiliations") {
  const { data, error } = await supabase
    .from(table)
    .select("id, created_at")
    .limit(10000);
  if (error) throw error;
  return data;
}

/** Every devil fruit / affiliation id, for the sitemap. */
export const getAllDevilFruitIds = unstable_cache(
  () => fetchAllIds("devil_fruits"),
  ["devil-fruits-all-ids"],
  { revalidate: REVALIDATE_SECONDS, tags: ["devil-fruits"] },
);
export const getAllAffiliationIds = unstable_cache(
  () => fetchAllIds("affiliations"),
  ["affiliations-all-ids"],
  { revalidate: REVALIDATE_SECONDS, tags: ["affiliations"] },
);

async function fetchRelatedFruits(type: string, excludeId: string) {
  const { data, error } = await supabase
    .from("devil_fruits")
    .select("id, name, type, sub_type, image_url")
    .eq("type", type)
    .neq("id", excludeId)
    .not("image_url", "is", null)
    .limit(24);
  if (error) throw error;
  // Rotate the pick per fruit so neighbours differ from page to page.
  const rows = data ?? [];
  const offset = excludeId.charCodeAt(0) % Math.max(1, rows.length);
  return [...rows.slice(offset), ...rows.slice(0, offset)].slice(0, 4);
}

/** A few other fruits of the same type, with art. */
export const getRelatedFruits = unstable_cache(
  fetchRelatedFruits,
  ["related-fruits"],
  { revalidate: REVALIDATE_SECONDS, tags: ["devil-fruits"] },
);
