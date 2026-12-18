import { NextResponse } from "next/server";

/** Browsers and other shared caches: the data layer's 60s revalidate window. */
const CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";

/**
 * Vercel's CDN only (it strips this header): a day, then refreshed in the
 * background. Data changes only through the sync scripts and direct DB edits,
 * which all end with `/internal/revalidate`; that empties these entries at
 * once through {@link API_CACHE_TAG}, and every deployment starts a fresh cache.
 */
const CDN_CACHE_CONTROL =
  "public, max-age=86400, stale-while-revalidate=604800";

/** CDN cache tag on every API response, purged by `/internal/revalidate`. */
export const API_CACHE_TAG = "api";

/** JSON response for public API routes, with CDN/browser caching headers attached. */
export function apiJson<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...init?.headers,
      "Cache-Control": CACHE_CONTROL,
      "Vercel-CDN-Cache-Control": CDN_CACHE_CONTROL,
      "Vercel-Cache-Tag": API_CACHE_TAG,
    },
  });
}

/**
 * JSON response for a list endpoint: the page of rows as a plain array (the
 * body shape never changes), plus `X-Total-Count` (rows across all pages) and
 * an RFC 8288 `Link` header with `first`, `prev`, `next` and `last` URLs that
 * keep the request's other query params. A request that paged with `offset`
 * gets offset links back (and no `page`), so it can keep paging the same way.
 */
export function apiPage<T>(
  request: Request,
  data: T[],
  {
    page,
    limit,
    total,
    offset,
  }: { page: number; limit: number; total: number; offset?: number },
): NextResponse {
  const links =
    offset === undefined
      ? pageLinks(page, limit, total)
      : offsetLinks(offset, limit, total);
  const url = ([param, n]: [string, number]) => {
    // Links never carry cache-busters: the CDN shares this response between
    // the clean URL and every busted variant of it (see proxy.ts).
    const raw = new URL(request.url);
    const u = withoutCacheBusters(raw) ?? raw;
    u.searchParams.delete(param === "page" ? "offset" : "page");
    u.searchParams.set(param, String(n));
    u.searchParams.set("limit", String(limit));
    return u.toString();
  };

  return apiJson(data, {
    headers: {
      "X-Total-Count": String(total),
      Link: links
        .map(([rel, target]) => `<${url(target)}>; rel="${rel}"`)
        .join(", "),
    },
  });
}

type LinkTarget = [rel: string, target: [param: string, n: number]];

function pageLinks(page: number, limit: number, total: number): LinkTarget[] {
  const lastPage = Math.max(1, Math.ceil(total / limit));
  const at = (n: number): [string, number] => ["page", n];
  const links: LinkTarget[] = [["first", at(1)]];
  if (page > 1) links.push(["prev", at(Math.min(page - 1, lastPage))]);
  if (page < lastPage) links.push(["next", at(page + 1)]);
  links.push(["last", at(lastPage)]);
  return links;
}

function offsetLinks(
  offset: number,
  limit: number,
  total: number,
): LinkTarget[] {
  // The last full window: where `page=last` would start.
  const last = Math.max(0, (Math.ceil(total / limit) - 1) * limit);
  const at = (n: number): [string, number] => ["offset", n];
  const links: LinkTarget[] = [["first", at(0)]];
  if (offset > 0)
    links.push(["prev", at(Math.max(0, Math.min(offset - limit, last)))]);
  if (offset + limit < total) links.push(["next", at(offset + limit)]);
  links.push(["last", at(last)]);
  return links;
}

/** Params that never change a response, only the cache key. */
const CACHE_BUSTER = /^(_|cb|fbclid|gclid|utm_[a-z]+)$/i;

/** The URL without cache-buster params, or null when it has none. */
export function withoutCacheBusters(url: URL): URL | null {
  const drop = [...url.searchParams.keys()].filter((k) => CACHE_BUSTER.test(k));
  if (drop.length === 0) return null;
  const clean = new URL(url);
  for (const k of drop) clean.searchParams.delete(k);
  return clean;
}
