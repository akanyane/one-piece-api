import { isUuid } from "@/lib/uuid";

/** A race slug, as /api/races returns them ("fish-men", "mink-tribe"). */
export const RACE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A canon arc number in a query string: positive integer, no sign or leading zeros. */
const ARC_NUMBER = /^[1-9]\d{0,5}$/;

export const HAKI_KINDS = ["observation", "armament", "conquerors"] as const;
export type HakiKind = (typeof HAKI_KINDS)[number];

/** Accepted spellings per kind; the wiki calls Conqueror's "Supreme King". */
const HAKI_ALIASES: Record<string, HakiKind> = {
  observation: "observation",
  armament: "armament",
  conquerors: "conquerors",
  conqueror: "conquerors",
  "conqueror's": "conquerors",
  "supreme king": "conquerors",
  "supreme-king": "conquerors",
};

export type AgeBand = "all" | "0-12" | "13-17" | "18-29" | "30-59" | "60+";

const AGE_BANDS = new Set<AgeBand>([
  "all",
  "0-12",
  "13-17",
  "18-29",
  "30-59",
  "60+",
]);

/** Debut arc from a site URL (canon number or UUID); anything else means no filter. */
export function parseDebutArc(
  raw: string | string[] | undefined,
): { id: string } | { number: number } | undefined {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (!v) return undefined;
  if (isUuid(v)) return { id: v };
  if (ARC_NUMBER.test(v)) return { number: Number(v) };
  return undefined;
}

/**
 * Which characters a list shows: canon only (the default), non-canon only
 * (movies, anime-only filler, games, novels, stage shows) or both.
 */
export type CanonFilter = boolean | "all";

/** `canon` from a site URL: `false` or `all`; anything else means canon only. */
export function parseCanon(
  raw: string | string[] | undefined,
): CanonFilter | undefined {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (v === "false") return false;
  if (v === "all") return "all";
  return undefined;
}

/**
 * `canon` from a public API request (/api/characters, /api/devil-fruits):
 * `true`, `false` or `all`, any case. Blank means absent (the endpoint's
 * default, canon only); anything else is an error (a 400).
 */
export function parseCanonParam(
  params: URLSearchParams,
): CanonFilter | undefined | { error: string } {
  const v = params.get("canon")?.trim().toLowerCase();
  if (!v) return undefined;
  if (v === "all") return "all";
  if (v === "true" || v === "false") return v === "true";
  return { error: "Invalid canon: use true, false or all" };
}

/**
 * Where a non-canon character comes from, in the order the site lists them.
 * Canon characters have no source.
 */
export const CHARACTER_SOURCES = [
  "anime",
  "movie",
  "special",
  "game",
  "novel",
  "stage",
  "live-action",
  "other",
] as const;
export type CharacterSource = (typeof CHARACTER_SOURCES)[number];

function asSource(v: string | undefined): CharacterSource | undefined {
  return CHARACTER_SOURCES.find((s) => s === v);
}

/** `source` from a site URL; anything unknown means no filter. */
export function parseSource(
  raw: string | string[] | undefined,
): CharacterSource | undefined {
  return asSource((Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase());
}

/** Race slug from a site URL; anything malformed means no filter. */
export function parseRaceSlug(
  raw: string | string[] | undefined,
): string | undefined {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return v && RACE_SLUG.test(v) ? v : undefined;
}

/** Haki kind from a site URL; anything unknown means no filter. */
export function parseHakiKind(
  raw: string | string[] | undefined,
): HakiKind | undefined {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return v ? HAKI_ALIASES[v] : undefined;
}

export function parseAgeBand(raw: string | string[] | undefined): AgeBand {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v && AGE_BANDS.has(v as AgeBand)) return v as AgeBand;
  return "all";
}

const MAX_Q = 120;

export function parseNameQuery(raw: string | string[] | undefined): string {
  const v = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  // The query goes into a PostgREST `or=(...)` filter: drop its syntax chars
  // (`,` `(` `)` `"` `\`), plus `*`, which PostgREST treats as a LIKE wildcard.
  return v
    .slice(0, MAX_Q)
    .replace(/[,()"\\*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildCharactersListHref(opts: {
  page: number;
  limit: number;
  q: string;
  ageBand: AgeBand;
  haki?: HakiKind;
  /** Arc number or UUID, as given. */
  debutArc?: string;
  /** Race slug. */
  race?: string;
  /** Omitted or `true`: canon only, so it stays out of the URL. */
  canon?: CanonFilter;
  /** A non-canon source; implies non-canon, so `canon` is dropped. */
  source?: CharacterSource;
}): string {
  const params = new URLSearchParams({
    page: String(opts.page),
    limit: String(opts.limit),
  });
  if (opts.q) params.set("q", opts.q);
  if (opts.ageBand !== "all") params.set("ageBand", opts.ageBand);
  if (opts.haki) params.set("haki", opts.haki);
  if (opts.debutArc) params.set("debutArc", opts.debutArc);
  if (opts.race) params.set("race", opts.race);
  if (opts.source) params.set("source", opts.source);
  else if (opts.canon === false || opts.canon === "all") {
    params.set("canon", String(opts.canon));
  }
  return `/characters?${params.toString()}`;
}

export function ageRangeForBand(band: AgeBand): {
  min: number | null;
  max: number | null;
} {
  switch (band) {
    case "0-12":
      return { min: 0, max: 12 };
    case "13-17":
      return { min: 13, max: 17 };
    case "18-29":
      return { min: 18, max: 29 };
    case "30-59":
      return { min: 30, max: 59 };
    case "60+":
      return { min: 60, max: null };
    default:
      return { min: null, max: null };
  }
}

export const CHARACTER_STATUSES = ["Alive", "Deceased", "Unknown"] as const;
export type CharacterStatus = (typeof CHARACTER_STATUSES)[number];

export type CharacterFilters = {
  status?: CharacterStatus;
  /** Affiliation UUID: current members only. */
  affiliation?: string;
  /** Devil fruit UUID: its current user only. */
  devilFruit?: string;
  /** `true`: eats a devil fruit now; `false`: doesn't. */
  hasDevilFruit?: boolean;
  /** Characters who can use this kind of haki. */
  haki?: HakiKind;
  /** Characters whose debut falls in this arc (UUID or canon number). */
  debutArc?: { id: string } | { number: number };
  /** Characters of this race, by slug ("fish-men", "mink-tribe"). */
  race?: string;
  /** Absent means canon only; `false` non-canon only; `"all"` both. */
  canon?: CanonFilter;
  /** Non-canon characters from this source only (implies `canon: false`). */
  source?: CharacterSource;
};

/**
 * `status`, `affiliation`, `devilFruit`, `hasDevilFruit`, `haki`, `debutArc`, `race`, `canon` and `source` from a public API
 * request. Blank values count as absent; anything else that isn't valid is an
 * error (a 400), so a typo never silently returns every character.
 */
export function parseCharacterFilters(
  params: URLSearchParams,
): { filters: CharacterFilters } | { error: string } {
  const get = (key: string) => params.get(key)?.trim() || undefined;
  const filters: CharacterFilters = {};

  const status = get("status")?.toLowerCase();
  if (status) {
    const match = CHARACTER_STATUSES.find((s) => s.toLowerCase() === status);
    if (!match) {
      return { error: "Invalid status: use alive, deceased or unknown" };
    }
    filters.status = match;
  }

  for (const key of ["affiliation", "devilFruit"] as const) {
    const id = get(key)?.toLowerCase();
    if (!id) continue;
    if (!isUuid(id)) return { error: `Invalid ${key}: expected a UUID` };
    filters[key] = id;
  }

  const has = get("hasDevilFruit")?.toLowerCase();
  if (has) {
    if (has !== "true" && has !== "false") {
      return { error: "Invalid hasDevilFruit: use true or false" };
    }
    filters.hasDevilFruit = has === "true";
  }

  const haki = get("haki")?.toLowerCase();
  if (haki) {
    const match = HAKI_ALIASES[haki];
    if (!match) {
      return { error: "Invalid haki: use observation, armament or conquerors" };
    }
    filters.haki = match;
  }

  const arc = get("debutArc")?.toLowerCase();
  if (arc) {
    if (isUuid(arc)) filters.debutArc = { id: arc };
    else if (ARC_NUMBER.test(arc)) filters.debutArc = { number: Number(arc) };
    else {
      return {
        error: "Invalid debutArc: expected a UUID or a canon arc number",
      };
    }
  }

  const race = get("race")?.toLowerCase();
  if (race) {
    if (!RACE_SLUG.test(race)) {
      return { error: "Invalid race: expected a race slug like fish-men" };
    }
    filters.race = race;
  }

  const canon = parseCanonParam(params);
  if (typeof canon === "object") return canon;
  if (canon !== undefined) filters.canon = canon;

  const source = get("source")?.toLowerCase();
  if (source) {
    const match = asSource(source);
    if (!match) {
      return { error: `Invalid source: use ${CHARACTER_SOURCES.join(", ")}` };
    }
    // Only non-canon characters have a source.
    if (filters.canon === true) {
      return { error: "source can't be combined with canon=true" };
    }
    filters.source = match;
    filters.canon = false;
  }

  if (filters.devilFruit && filters.hasDevilFruit === false) {
    return { error: "devilFruit can't be combined with hasDevilFruit=false" };
  }
  return { filters };
}
