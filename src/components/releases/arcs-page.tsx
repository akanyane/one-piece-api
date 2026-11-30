import { BookText, Sailboat, Tv } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { arcParam, Glare, Pinned } from "@/components/releases/release-cards";
import { JsonLd } from "@/components/seo/json-ld";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getReleases } from "@/lib/data";
import { cn } from "@/lib/utils";

const TITLE = "Arcs";
const DESCRIPTION =
  "Every story arc of One Piece, grouped by saga, with its chapters, episodes and volumes — plus the anime-only filler arcs.";

export const arcsMetadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/arcs" },
  openGraph: {
    type: "website",
    siteName: "One Piece API",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export type ArcRow = {
  id: string;
  slug: string;
  number: number | null;
  name: { en?: string | null; jp?: string | null; romaji?: string | null };
  type: "canon" | "filler";
  saga: string | null;
  chapter_start: number | null;
  chapter_end: number | null;
  volume_start: number | null;
  volume_end: number | null;
  episode_start: number | null;
  episode_end: number | null;
};

const range = (start: number | null, end: number | null) =>
  start === null ? null : start === end ? `${start}` : `${start}–${end ?? "…"}`;

async function loadArcs(): Promise<ArcRow[] | null> {
  try {
    // 49 arcs today; one page holds them all.
    const { data } = await getReleases("arcs", { page: 1, limit: 100 });
    return data as unknown as ArcRow[];
  } catch {
    return null;
  }
}

/** Canon arcs grouped by saga, in story order. */
function bySaga(arcs: ArcRow[]) {
  const groups = new Map<string, ArcRow[]>();
  for (const arc of arcs) {
    if (arc.type !== "canon") continue;
    const saga = arc.saga ?? "Other";
    groups.set(saga, [...(groups.get(saga) ?? []), arc]);
  }
  return [...groups.entries()]
    .map(([saga, items]) => ({
      saga,
      arcs: items.sort((a, b) => (a.number ?? 0) - (b.number ?? 0)),
    }))
    .sort((a, b) => (a.arcs[0].number ?? 0) - (b.arcs[0].number ?? 0));
}

export async function ArcsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const view = type === "filler" ? "filler" : "canon";
  const arcs = await loadArcs();
  const canon = arcs?.filter((a) => a.type === "canon") ?? [];
  const fillers = arcs?.filter((a) => a.type === "filler") ?? [];
  const running = canon.find(
    (a) => a.chapter_start !== null && a.chapter_end === null,
  );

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
              Story · Arcs
            </p>
            <h1 className="font-display text-3xl font-medium tracking-tight text-balance text-foreground md:text-4xl">
              Arcs
            </h1>
            <p className="text-pretty text-sm/relaxed text-muted-foreground md:text-base/relaxed">
              {DESCRIPTION} Also at{" "}
              <a
                className="font-mono text-[0.8125rem] text-foreground/90 underline-offset-4 hover:underline"
                href="/api/arcs"
              >
                /api/arcs
              </a>
              .
            </p>
          </div>
          {running ? <RunningCard arc={running} /> : null}
        </div>

        <nav aria-label="Arc type" className="mb-8 flex gap-1.5">
          {(
            [
              ["canon", `Canon · ${canon.length}`, "/arcs"],
              ["filler", `Filler · ${fillers.length}`, "/arcs?type=filler"],
            ] as const
          ).map(([value, label, href]) => (
            <Link
              aria-current={view === value ? "page" : undefined}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                view === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border/80 bg-card/85 text-muted-foreground hover:text-foreground",
              )}
              href={href}
              key={value}
            >
              {label}
            </Link>
          ))}
        </nav>

        {arcs === null ? (
          <Card className="border-destructive/30 bg-card/90">
            <CardHeader>
              <CardTitle>Could not load arcs</CardTitle>
              <CardDescription>
                The API did not return data. Try again in a moment.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <>
            <JsonLd
              data={{
                "@context": "https://schema.org",
                "@type": "ItemList",
                itemListElement: (view === "canon" ? canon : fillers).map(
                  (arc, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    item: { "@type": "CreativeWork", name: arc.name.en },
                  }),
                ),
              }}
            />
            {view === "canon" ? (
              <div className="space-y-12">
                {bySaga(canon).map(({ saga, arcs: sagaArcs }) => (
                  <section
                    aria-labelledby={`saga-${sagaArcs[0].slug}`}
                    key={saga}
                  >
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-3">
                      <h2
                        className="font-display text-2xl font-medium tracking-tight text-foreground"
                        id={`saga-${sagaArcs[0].slug}`}
                      >
                        {saga}
                      </h2>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {sagaArcs.length}{" "}
                        {sagaArcs.length === 1 ? "arc" : "arcs"} · ch.{" "}
                        {range(
                          sagaArcs[0].chapter_start,
                          sagaArcs.at(-1)?.chapter_end ?? null,
                        )}
                      </p>
                    </div>
                    <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                      {sagaArcs.map((arc, i) => (
                        <li key={arc.id}>
                          <Reveal className="h-full" index={i}>
                            <ArcCard arc={arc} index={i} />
                          </Reveal>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <>
                <p className="mb-6 max-w-2xl text-sm/relaxed text-muted-foreground">
                  Anime-only stories that aired between canon arcs. They have no
                  manga chapters and no arc number.
                </p>
                <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                  {fillers.map((arc, i) => (
                    <li key={arc.id}>
                      <Reveal className="h-full" index={i}>
                        <ArcCard
                          after={
                            // Arcs come in anime order: the canon arc aired just before.
                            arcs
                              .slice(0, arcs.indexOf(arc))
                              .findLast((a) => a.type === "canon")?.name.en
                          }
                          arc={arc}
                          index={i}
                        />
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function RunningCard({ arc }: { arc: ArcRow }) {
  return (
    <Link
      className="group flex min-w-0 items-center gap-5 rounded-2xl border border-border/80 bg-card/85 px-5 py-4 shadow-sm backdrop-blur-md transition-colors hover:border-primary/40 md:max-w-sm"
      href={`/chapters?arc=${arcParam(arc)}`}
    >
      <div className="shrink-0 text-center">
        <p className="flex items-center gap-1.5 text-[0.65rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
          Now
        </p>
        <p className="font-display text-3xl font-medium text-primary tabular-nums">
          {arc.number}
        </p>
      </div>
      <div className="min-w-0 border-l border-border/70 pl-5">
        <p className="truncate font-medium text-foreground">{arc.name.en}</p>
        <p className="text-xs text-muted-foreground">
          Since chapter {arc.chapter_start}
          {arc.episode_start ? ` · episode ${arc.episode_start}` : ""}
        </p>
      </div>
    </Link>
  );
}

/** A small compass rose, drawn in currentColor. */
function CompassRose({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="50"
        cy="50"
        r="38"
        stroke="currentColor"
        strokeDasharray="2 4"
        strokeWidth="1"
      />
      <path d="M50 4 L57 50 L50 96 L43 50 Z" fill="currentColor" />
      <path
        d="M4 50 L50 43 L96 50 L50 57 Z"
        fill="currentColor"
        opacity="0.6"
      />
      <path
        d="M18 18 L53 47 L82 82 L47 53 Z M82 18 L53 53 L18 82 L47 47 Z"
        fill="currentColor"
        opacity="0.3"
      />
    </svg>
  );
}

/** An arc as a sea chart: parchment, wax-seal number, voyage line, ink stamps. */
function ArcCard({
  arc,
  after,
  index,
}: {
  arc: ArcRow;
  after?: string | null;
  index: number;
}) {
  const param = arcParam(arc);
  const chapters = range(arc.chapter_start, arc.chapter_end);
  const episodes = range(arc.episode_start, arc.episode_end);
  const volumes = range(arc.volume_start, arc.volume_end);
  // The voyage line spans the arc's main medium: chapters, or episodes for filler.
  const [from, to, unit] =
    arc.chapter_start !== null
      ? [arc.chapter_start, arc.chapter_end, "ch."]
      : [arc.episode_start, arc.episode_end, "ep."];
  const title = (arc.name.en ?? "").replace(/ Arc$/, "");
  return (
    <Pinned index={index} tilt={6}>
      <article
        className={cn(
          "sea-chart relative flex h-full flex-col gap-3.5 overflow-hidden p-4 [container-type:inline-size]",
          arc.type === "filler" && "sea-chart-filler",
        )}
      >
        <CompassRose className="pointer-events-none absolute -right-7 -bottom-7 size-32 text-[#2a1a0e]/[0.08]" />

        <div className="relative flex items-start gap-3">
          {arc.number !== null ? (
            <span className="wax-seal font-wanted flex size-12 shrink-0 items-center justify-center rounded-full text-lg tabular-nums">
              {arc.number}
            </span>
          ) : (
            <span className="font-wanted mt-1 shrink-0 -rotate-[9deg] border-2 border-[#8e231b]/70 px-1.5 py-0.5 text-[0.7rem] tracking-[0.12em] text-[#8e231b] mix-blend-multiply">
              FILLER
            </span>
          )}
          <div className="min-w-0">
            <p className="font-mono text-[0.55rem] tracking-[0.26em] text-[#2a1a0e]/60 uppercase">
              {arc.saga ?? "Anime only"}
            </p>
            <h3 className="font-wanted mt-0.5 leading-[1.05] tracking-[0.02em] text-balance uppercase text-[clamp(1rem,8.5cqw,1.35rem)]">
              {title}
            </h3>
            {arc.name.jp ? (
              <p
                className="font-kana mt-1 truncate text-xs text-[#2a1a0e]/70"
                lang="ja"
              >
                {arc.name.jp}
              </p>
            ) : null}
            {after ? (
              <p className="mt-1 text-xs text-[#2a1a0e]/65 italic">
                Aired after the {after}
              </p>
            ) : null}
          </div>
        </div>

        {from !== null ? (
          <div className="relative flex items-center gap-2 font-mono text-[0.6rem] text-[#2a1a0e]/75 tabular-nums">
            <span>
              {unit} {from}
            </span>
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#2a1a0e]/35" />
            <Sailboat
              aria-hidden
              className="size-4 shrink-0 text-[#2a1a0e]/70"
            />
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#2a1a0e]/35" />
            <span>{to ?? "…"}</span>
          </div>
        ) : null}

        <dl className="relative grid grid-cols-3 divide-x divide-[#2a1a0e]/20 border-y border-[#2a1a0e]/20 py-1.5 text-center">
          {(
            [
              ["Chapters", chapters],
              ["Episodes", episodes],
              ["Volumes", volumes],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt className="font-mono text-[0.5rem] tracking-[0.2em] text-[#2a1a0e]/55 uppercase">
                {label}
              </dt>
              <dd className="text-[0.75rem] font-semibold tabular-nums">
                {value ?? "—"}
              </dd>
            </div>
          ))}
        </dl>

        <div className="relative mt-auto flex flex-wrap gap-1.5">
          {chapters ? (
            <Link
              className="ink-stamp relative z-10 inline-flex items-center gap-1.5 rounded-sm px-2 py-1 font-mono text-[0.62rem] tracking-[0.14em] uppercase transition-colors"
              href={`/chapters?arc=${param}&order=oldest`}
            >
              <BookText aria-hidden className="size-3.5" />
              Chapters
            </Link>
          ) : null}
          {episodes ? (
            <Link
              className="ink-stamp relative z-10 inline-flex items-center gap-1.5 rounded-sm px-2 py-1 font-mono text-[0.62rem] tracking-[0.14em] uppercase transition-colors"
              href={`/episodes?arc=${param}&order=oldest`}
            >
              <Tv aria-hidden className="size-3.5" />
              Episodes
            </Link>
          ) : null}
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}
