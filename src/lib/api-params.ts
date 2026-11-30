import { parseNameQuery } from "@/lib/characters-catalog-url";

export const MAX_LIMIT = 100;
/** Far beyond any real catalog; keeps `(page - 1) * limit` inside Postgres' integer range. */
export const MAX_PAGE = 10_000;

export function clampPage(page: number): number {
  return Math.min(Math.max(1, Math.floor(page || 1)), MAX_PAGE);
}

export function clampLimit(limit: number): number {
  return Math.min(Math.max(1, Math.floor(limit || 20)), MAX_LIMIT);
}

/** Same reach as the deepest page: keeps the range inside Postgres' integer range. */
export const MAX_OFFSET = MAX_PAGE * MAX_LIMIT;

export function clampOffset(offset: number): number {
  return Math.min(Math.max(0, Math.floor(offset || 0)), MAX_OFFSET);
}

/**
 * `page` / `limit` / `offset` from a public API request, clamped to safe
 * ranges. `offset` (rows to skip) is an alternative to `page` and wins when
 * both are given; a blank or non-numeric offset counts as absent. `page` is
 * then the page that offset falls in, for callers that only know pages.
 */
export function parsePagination(params: URLSearchParams): {
  page: number;
  limit: number;
  offset?: number;
} {
  const limit = clampLimit(Number(params.get("limit")));
  const rawOffset = params.get("offset")?.trim();
  if (rawOffset && Number.isFinite(Number(rawOffset))) {
    const offset = clampOffset(Number(rawOffset));
    return { page: clampPage(Math.floor(offset / limit) + 1), limit, offset };
  }
  return { page: clampPage(Number(params.get("page"))), limit };
}

/**
 * Params accepted as the name search, in priority order. `search` and `name`
 * are aliases people reach for before reading the docs; without them the
 * search was silently ignored and the whole list came back.
 */
export const SEARCH_PARAMS = ["q", "search", "name"] as const;

/** Sanitized name search (`q`, or an alias) from a public API request, or `undefined` when blank. */
export function parseSearch(params: URLSearchParams): string | undefined {
  for (const key of SEARCH_PARAMS) {
    const q = parseNameQuery(params.get(key) ?? undefined);
    if (q) return q;
  }
  return undefined;
}
