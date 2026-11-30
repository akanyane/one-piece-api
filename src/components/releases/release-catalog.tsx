import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Search,
  X,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import {
  arcParam,
  ChapterPage,
  EpisodeScreen,
  MovieTicket,
  type ReleaseCardRow,
  VolumeCover,
} from "@/components/releases/release-cards";
import { ReleasePagination } from "@/components/releases/release-pagination";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { parseArc } from "@/lib/api-release-params";
import { parseNameQuery } from "@/lib/characters-catalog-url";
import {
  type ArcRef,
  getRelease,
  getReleases,
  type ReleaseTable,
} from "@/lib/data";
import {
  catalogHref,
  formatReleaseDate,
  type ReleaseOrder,
} from "@/lib/release-catalog";
import { cn } from "@/lib/utils";

export type ReleaseRow = ReleaseCardRow;
export { arcParam };

type Config = {
  title: string;
  eyebrow: string;
  description: string;
  singular: string;
  plural: string;
  /** Grid columns for this object's shape (pages, covers, screens, tickets). */
  grid: string;
  limits: readonly number[];
  defaultOrder: ReleaseOrder;
  placeholder: string;
};

/** Tables with a flat catalog page here; arcs have their own page (grouped by saga). */
export type CatalogTable = Exclude<ReleaseTable, "arcs">;

export const RELEASE_CONFIG: Record<CatalogTable, Config> = {
  chapters: {
    title: "Chapters",
    eyebrow: "Weekly Shōnen Jump · Manga",
    description:
      "Every released chapter of the manga, from Romance Dawn to this week's issue, with its Japanese title and Jump release date.",
    singular: "chapter",
    plural: "chapters",
    grid: "grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4",
    limits: [24, 48, 96],
    defaultOrder: "newest",
    placeholder: "Search chapter titles…",
  },
  volumes: {
    title: "Volumes",
    eyebrow: "Tankōbon · Manga",
    description:
      "The collected volumes, each with the range of chapters it gathers and its release date in Japan.",
    singular: "volume",
    plural: "volumes",
    grid: "grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4",
    limits: [24, 48, 96],
    defaultOrder: "newest",
    placeholder: "Search volume titles…",
  },
  episodes: {
    title: "Episodes",
    eyebrow: "Fuji TV · Anime",
    description:
      "Every aired episode of the anime with its Japanese title and original broadcast date.",
    singular: "episode",
    plural: "episodes",
    grid: "gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-9",
    limits: [24, 48, 96],
    defaultOrder: "newest",
    placeholder: "Search episode titles…",
  },
  movies: {
    title: "Movies",
    eyebrow: "Theatrical films · Anime",
    description:
      "The One Piece films released in Japanese theaters, numbered in release order.",
    singular: "movie",
    plural: "movies",
    grid: "gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-x-7 lg:gap-y-9",
    limits: [24],
    defaultOrder: "oldest",
    placeholder: "Search movie titles…",
  },
};

export function releaseMetadata(kind: CatalogTable): Metadata {
  const { title, description } = RELEASE_CONFIG[kind];
  return {
    title,
    description,
    alternates: { canonical: `/${kind}` },
    openGraph: {
      type: "website",
      siteName: "One Piece API",
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export type ReleaseSearchParams = Promise<{
  page?: string;
  limit?: string;
  q?: string;
  order?: string;
  arc?: string;
}>;

async function load(
  kind: CatalogTable,
  params: Parameters<typeof getReleases>[1],
) {
  try {
    const { data, count } = await getReleases(kind, params);
    return { ok: true as const, data: data as unknown as ReleaseRow[], count };
  } catch {
    return { ok: false as const };
  }
}

const releaseDate = (row: ReleaseRow) =>
  row.release_date ?? row.air_date ?? null;

/** Shared page for /chapters, /volumes, /episodes and /movies. */
export async function ReleaseCatalogPage({
  kind,
  searchParams,
}: {
  kind: CatalogTable;
  searchParams: ReleaseSearchParams;
}) {
  const config = RELEASE_CONFIG[kind];
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page) || 1));
  const rawLimit = Number(sp.limit);
  const limit = config.limits.includes(rawLimit) ? rawLimit : config.limits[0];
  const q = parseNameQuery(sp.q);
  const order: ReleaseOrder =
    sp.order === "newest" || sp.order === "oldest"
      ? sp.order
      : config.defaultOrder;
  // Chapters and episodes can be narrowed to one arc (?arc=31 or a UUID);
  // a malformed value is ignored rather than erroring the page.
  const parsedArc =
    (kind === "chapters" || kind === "episodes") && sp.arc
      ? parseArc(new URLSearchParams({ arc: sp.arc }))
      : {};
  const arc: ArcRef | undefined =
    "arc" in parsedArc ? parsedArc.arc : undefined;
  const state = {
    page,
    limit,
    q,
    order,
    arc: arc ? ("id" in arc ? arc.id : String(arc.number)) : undefined,
  };
  const href = (patch: Partial<typeof state>) =>
    catalogHref(kind, { ...state, ...patch }, config);

  const [result, latest, arcRow] = await Promise.all([
    load(kind, { page, limit, q, arc, newestFirst: order === "newest" }),
    load(kind, { page: 1, limit: 1, newestFirst: true }),
    arc ? getRelease("arcs", arc).catch(() => null) : null,
  ]);
  const arcInfo = arcRow as ArcSummary | null;
  const newest = latest.ok ? latest.data[0] : undefined;
  const total = latest.ok ? latest.count : null;

  return (
    <div
      className={cn(
        "surface-story relative min-h-[calc(100dvh-theme(spacing.14))] overflow-x-clip bg-background text-foreground",
        "[--font-heading:var(--font-display)]",
      )}
    >
      <PageBackdrop />
      <SiteHeader />

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
        <div className="mb-10 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="font-display text-[0.7rem] font-medium tracking-[0.28em] text-primary uppercase">
              {config.eyebrow}
            </p>
            <h1 className="font-display text-3xl font-medium tracking-tight text-balance text-foreground md:text-4xl">
              {config.title}
            </h1>
            <p className="text-pretty text-sm/relaxed text-muted-foreground md:text-base/relaxed">
              {config.description} Also at{" "}
              <a
                className="font-mono text-[0.8125rem] text-foreground/90 underline-offset-4 hover:underline"
                href={`/api/${kind}`}
              >
                /api/{kind}
              </a>
              .
            </p>
          </div>
          {newest ? (
            <LatestCard config={config} row={newest} total={total} />
          ) : null}
        </div>

        <Toolbar config={config} href={href} kind={kind} state={state} />

        {arc ? (
          <ArcFilterChip
            arc={arcInfo}
            clearHref={href({ page: 1, arc: undefined })}
            kind={kind}
          />
        ) : null}

        {!result.ok ? (
          <Card className="border-destructive/30 bg-card/90">
            <CardHeader>
              <CardTitle>Could not load {config.plural}</CardTitle>
              <CardDescription>
                The API did not return data. Try again in a moment.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="rounded-full px-3.5"
                nativeButton={false}
                render={<Link href={href({})} />}
                variant="outline"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : result.data.length === 0 ? (
          <Card className="bg-card/90">
            <CardHeader>
              <CardTitle>
                {q
                  ? `No ${config.plural} match “${q}”`
                  : arc
                    ? `No ${config.plural} in this arc`
                    : `No ${config.plural} here`}
              </CardTitle>
              <CardDescription>
                {q
                  ? "Titles are searched in English, Japanese and romaji. Try a shorter word."
                  : "This page is empty. Go back to the first page."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className="rounded-full px-3.5"
                nativeButton={false}
                render={<Link href={href({ page: 1, q: undefined })} />}
              >
                {q ? "Clear search" : "First page"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <JsonLd
              data={{
                "@context": "https://schema.org",
                "@type": "ItemList",
                itemListElement: result.data.map((row, index) => ({
                  "@type": "ListItem",
                  position: (page - 1) * limit + index + 1,
                  item: {
                    "@type": "CreativeWork",
                    name: row.name.en ?? `${config.title} ${row.number}`,
                  },
                })),
              }}
            />
            <ul className={cn("grid", config.grid)}>
              {result.data.map((row, i) => (
                <li key={row.id}>
                  <Reveal className="h-full" index={i}>
                    {kind === "chapters" ? (
                      <ChapterPage index={i} row={row} showArc={!arc} />
                    ) : kind === "episodes" ? (
                      <EpisodeScreen index={i} row={row} showArc={!arc} />
                    ) : kind === "volumes" ? (
                      <VolumeCover
                        chaptersHref={
                          row.chapter_start
                            ? catalogHref(
                                "chapters",
                                {
                                  page: Math.ceil(row.chapter_start / 48),
                                  limit: 48,
                                  order: "oldest",
                                },
                                RELEASE_CONFIG.chapters,
                              )
                            : undefined
                        }
                        index={i}
                        row={row}
                      />
                    ) : (
                      <MovieTicket index={i} row={row} />
                    )}
                  </Reveal>
                </li>
              ))}
            </ul>
            {result.count > limit || page > 1 ? (
              <div className="mt-10">
                <ReleasePagination
                  count={result.count}
                  href={(p, l) => href({ page: p, limit: l })}
                  limit={limit}
                  limits={config.limits}
                  noun={[config.singular, config.plural]}
                  page={page}
                  resultCount={result.data.length}
                />
              </div>
            ) : null}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function LatestCard({
  row,
  config,
  total,
}: {
  row: ReleaseRow;
  config: Config;
  total: number | null;
}) {
  return (
    <div className="flex min-w-0 items-center gap-5 rounded-2xl border border-border/80 bg-card/85 px-5 py-4 shadow-sm backdrop-blur-md md:max-w-sm">
      <div className="shrink-0 text-center">
        <p className="text-[0.65rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          Latest
        </p>
        <p className="font-display text-3xl font-medium text-primary tabular-nums">
          {row.number}
        </p>
      </div>
      <div className="min-w-0 border-l border-border/70 pl-5">
        <p className="truncate font-medium text-foreground">{row.name.en}</p>
        <p className="text-xs text-muted-foreground">
          {formatReleaseDate(releaseDate(row))}
          {total !== null ? (
            <>
              {" "}
              · {total.toLocaleString("en-US")} {config.plural}
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}

function Toolbar({
  kind,
  config,
  state,
  href,
}: {
  kind: CatalogTable;
  config: Config;
  state: { limit: number; q?: string; order: ReleaseOrder; arc?: string };
  href: (patch: { page?: number; q?: string; order?: ReleaseOrder }) => string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <search className="w-full sm:max-w-sm">
        {/* Plain GET form: works without JavaScript and keeps a shareable URL. */}
        <form action={`/${kind}`} className="relative w-full sm:max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label={`Search ${config.plural}`}
            className="h-10 w-full rounded-full border border-border/80 bg-card/85 pr-10 pl-10 text-sm shadow-sm backdrop-blur-md outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={state.q}
            name="q"
            placeholder={config.placeholder}
            type="search"
          />
          {state.order !== config.defaultOrder ? (
            <input name="order" type="hidden" value={state.order} />
          ) : null}
          {state.arc ? (
            <input name="arc" type="hidden" value={state.arc} />
          ) : null}
          {state.limit !== config.limits[0] ? (
            <input name="limit" type="hidden" value={state.limit} />
          ) : null}
          {state.q ? (
            <Link
              aria-label="Clear search"
              className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              href={href({ page: 1, q: undefined })}
            >
              <X aria-hidden className="size-3.5" />
            </Link>
          ) : null}
        </form>
      </search>

      <nav aria-label="Sort order" className="flex gap-1.5">
        {(
          [
            ["newest", "Newest first", ArrowDownWideNarrow],
            ["oldest", "Oldest first", ArrowUpNarrowWide],
          ] as const
        ).map(([value, label, Icon]) => (
          <Button
            aria-current={state.order === value ? "true" : undefined}
            className="rounded-full px-3"
            key={value}
            nativeButton={false}
            render={<Link href={href({ page: 1, order: value })} />}
            size="sm"
            variant={state.order === value ? "default" : "outline"}
          >
            <Icon data-icon="inline-start" />
            {label}
          </Button>
        ))}
      </nav>
    </div>
  );
}

type ArcSummary = {
  id: string;
  number: number | null;
  name: ReleaseRow["name"];
  type: string;
  saga?: string | null;
  chapter_start?: number | null;
  chapter_end?: number | null;
  episode_start?: number | null;
  episode_end?: number | null;
};

/** "Arc: Wano Country Arc · Wano Country Saga  ✕" above a filtered list. */
function ArcFilterChip({
  arc,
  kind,
  clearHref,
}: {
  arc: ArcSummary | null;
  kind: CatalogTable;
  clearHref: string;
}) {
  const [start, end] =
    kind === "chapters"
      ? [arc?.chapter_start, arc?.chapter_end]
      : [arc?.episode_start, arc?.episode_end];
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm">
      <span className="text-[0.65rem] font-medium tracking-[0.2em] text-primary uppercase">
        Arc
      </span>
      <span className="font-medium text-foreground">
        {arc?.name.en ?? "Unknown arc"}
      </span>
      {arc ? (
        <span className="text-xs text-muted-foreground">
          {[
            arc.saga ?? (arc.type === "filler" ? "Anime-only filler" : null),
            start
              ? `${kind === "chapters" ? "ch." : "ep."} ${start}–${end ?? "…"}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      ) : null}
      <span className="ml-auto flex items-center gap-1">
        <Link
          className="rounded-full px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
          href="/arcs"
        >
          All arcs
        </Link>
        <Link
          aria-label="Clear arc filter"
          className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          href={clearHref}
        >
          <X aria-hidden className="size-3.5" />
        </Link>
      </span>
    </div>
  );
}
