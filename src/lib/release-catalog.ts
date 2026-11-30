export type ReleaseOrder = "newest" | "oldest";

/**
 * URL of a release catalog page (/chapters, /volumes, …). Params equal to the
 * page's defaults are left out, so the canonical first page is just `/chapters`.
 */
export function catalogHref(
  path: string,
  state: {
    page?: number;
    limit?: number;
    q?: string;
    order?: ReleaseOrder;
    /** Arc filter as given: a canon arc number or an arc UUID. */
    arc?: string;
  },
  defaults: { limits: readonly number[]; defaultOrder: ReleaseOrder },
): string {
  const params = new URLSearchParams();
  if (state.arc) params.set("arc", state.arc);
  if (state.q) params.set("q", state.q);
  if (state.order && state.order !== defaults.defaultOrder) {
    params.set("order", state.order);
  }
  if (state.limit && state.limit !== defaults.limits[0]) {
    params.set("limit", String(state.limit));
  }
  if (state.page && state.page > 1) params.set("page", String(state.page));
  const qs = params.toString();
  return `/${path}${qs ? `?${qs}` : ""}`;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** "1997-07-19" → "Jul 19, 1997"; "" for a missing or malformed date. */
export function formatReleaseDate(date: string | null | undefined): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? "" : DATE_FORMAT.format(parsed);
}
