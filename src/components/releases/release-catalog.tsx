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

export type ReleaseRow = {
  id: string;
  number: number;
  name: { en?: string | null; jp?: string | null; romaji?: string | null };
  release_date?: string | null;
  air_date?: string | null;
  chapter_start?: number | null;
  chapter_end?: number | null;
  /** Chapters and episodes: the arc they belong to. */
  arc?: {
    id: string;
    number: number | null;
    name: ReleaseRow["name"];
    type: string;
  } | null;
};

/** `?arc=` value for an arc: its canon number when it has one, else its UUID. */
export const arcParam = (arc: { id: string; number: number | null }) =>
  arc.number !== null ? String(arc.number) : arc.id;

type Config = {
  title: string;
  eyebrow: string;
  description: string;
  singular: string;
  plural: string;
  /** Rows for chapters and episodes, cards for volumes and movies. */
  layout: "list" | "grid";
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
    layout: "list",
    limits: [25, 50, 100],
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
    layout: "grid",
    limits: [24, 48, 120],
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
    layout: "list",
    limits: [25, 50, 100],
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
    layout: "grid",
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
            {config.layout === "list" ? (
              <ol className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/80 bg-card/85 shadow-sm backdrop-blur-md">
                {result.data.map((row) => (
                  <ReleaseListRow
                    key={row.id}
                    kind={kind}
                    row={row}
                    showArc={!arc}
                  />
                ))}
              </ol>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {result.data.map((row, i) => (
                  <li key={row.id}>
                    <Reveal className="h-full" index={i}>
                      {kind === "volumes" ? (
                        <VolumeCard row={row} />
                      ) : (
                        <MovieCard row={row} />
                      )}
                    </Reveal>
                  </li>
                ))}
              </ul>
            )}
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

function SecondaryTitle({ row }: { row: ReleaseRow }) {
  const { jp, romaji } = row.name;
  if (!jp && !romaji) return null;
  return (
    <p className="mt-0.5 truncate text-xs text-muted-foreground">
      {jp ? <span lang="ja">{jp}</span> : null}
      {jp && romaji ? " · " : null}
      {romaji ? <i>{romaji}</i> : null}
    </p>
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

function ReleaseListRow({
  row,
  kind,
  showArc,
}: {
  row: ReleaseRow;
  kind: CatalogTable;
  showArc: boolean;
}) {
  const date = releaseDate(row);
  return (
    <li className="grid grid-cols-[3.75rem_minmax(0,1fr)] items-baseline gap-x-4 px-4 py-3.5 transition-colors hover:bg-accent/50 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:px-5">
      <span className="font-display text-xl font-medium text-primary tabular-nums sm:text-2xl">
        {row.number}
      </span>
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-pretty text-foreground sm:text-[0.9375rem]">
          {row.name.en}
        </h2>
        <SecondaryTitle row={row} />
        {showArc && row.arc ? (
          <Link
            className="mt-1.5 inline-flex max-w-full items-center rounded-full bg-secondary px-2 py-0.5 text-[0.7rem] font-medium text-secondary-foreground transition-colors hover:bg-primary/15"
            href={`/${kind}?arc=${arcParam(row.arc)}&order=oldest`}
          >
            <span className="truncate">{row.arc.name.en}</span>
          </Link>
        ) : null}
        {date ? (
          <time
            className="mt-1 block text-xs text-muted-foreground sm:hidden"
            dateTime={date}
          >
            {formatReleaseDate(date)}
          </time>
        ) : null}
      </div>
      {date ? (
        <time
          className="hidden text-xs whitespace-nowrap text-muted-foreground tabular-nums sm:block"
          dateTime={date}
        >
          {formatReleaseDate(date)}
        </time>
      ) : null}
    </li>
  );
}

function VolumeCard({ row }: { row: ReleaseRow }) {
  const date = releaseDate(row);
  const { chapter_start: start, chapter_end: end } = row;
  return (
    <article className="flex h-full overflow-hidden rounded-2xl border border-border/80 bg-card/90 shadow-sm backdrop-blur-md">
      {/* Spine */}
      <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 bg-primary text-primary-foreground">
        <span className="text-[0.6rem] font-medium tracking-[0.2em] uppercase opacity-80">
          Vol.
        </span>
        <span className="font-display text-2xl font-medium tabular-nums">
          {row.number}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-medium text-pretty text-foreground">
            {row.name.en}
          </h2>
          <SecondaryTitle row={row} />
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          {start && end ? (
            <Link
              className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground hover:bg-primary/15"
              href={catalogHref(
                "chapters",
                {
                  page: Math.ceil(start / 50),
                  limit: 50,
                  order: "oldest",
                },
                RELEASE_CONFIG.chapters,
              )}
            >
              Chapters {start}–{end}
            </Link>
          ) : null}
          {date ? <time dateTime={date}>{formatReleaseDate(date)}</time> : null}
        </div>
      </div>
    </article>
  );
}

function MovieCard({ row }: { row: ReleaseRow }) {
  const date = releaseDate(row);
  return (
    <article className="relative flex h-full flex-col gap-6 overflow-hidden rounded-2xl border border-border/80 bg-card/90 p-5 shadow-sm backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[0.7rem] font-medium tracking-[0.14em] text-primary uppercase">
          Film {row.number}
        </span>
        {date ? (
          <span
            aria-hidden
            className="font-display text-4xl leading-none font-medium text-foreground/10 tabular-nums"
          >
            {date.slice(0, 4)}
          </span>
        ) : null}
      </div>
      <div className="mt-auto min-w-0">
        <h2 className="font-display text-xl font-medium text-pretty text-foreground">
          {row.name.en}
        </h2>
        <SecondaryTitle row={row} />
        {date ? (
          <time
            className="mt-3 block text-xs text-muted-foreground"
            dateTime={date}
          >
            {formatReleaseDate(date)}
          </time>
        ) : null}
      </div>
    </article>
  );
}
