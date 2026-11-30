import { ArrowRight, BookText, Tv } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { arcParam } from "@/components/releases/release-catalog";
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
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {sagaArcs.map((arc, i) => (
                        <li key={arc.id}>
                          <Reveal className="h-full" index={i}>
                            <ArcCard arc={arc} />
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
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

function ArcCard({ arc, after }: { arc: ArcRow; after?: string | null }) {
  const param = arcParam(arc);
  const chapters = range(arc.chapter_start, arc.chapter_end);
  const episodes = range(arc.episode_start, arc.episode_end);
  const volumes = range(arc.volume_start, arc.volume_end);
  const jp = arc.name.jp;
  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-sm backdrop-blur-md">
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-medium tabular-nums",
            arc.number !== null
              ? "bg-primary text-primary-foreground"
              : "border border-dashed border-border bg-background/60 text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase",
          )}
        >
          {arc.number ?? "Filler"}
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-medium text-pretty text-foreground">
            {arc.name.en}
          </h3>
          {jp ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              <span lang="ja">{jp}</span>
              {arc.name.romaji ? (
                <>
                  {" "}
                  · <i>{arc.name.romaji}</i>
                </>
              ) : null}
            </p>
          ) : null}
          {after ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              After {after}
            </p>
          ) : null}
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-xs">
        {(
          [
            ["Chapters", chapters],
            ["Episodes", episodes],
            ["Volumes", volumes],
          ] as const
        ).map(([label, value]) => (
          <div className="rounded-lg bg-secondary/70 px-2 py-1.5" key={label}>
            <dt className="text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">
              {label}
            </dt>
            <dd className="font-medium text-foreground tabular-nums">
              {value ?? "—"}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto flex flex-wrap gap-1.5">
        {chapters ? (
          <Link
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            href={`/chapters?arc=${param}&order=oldest`}
          >
            <BookText aria-hidden className="size-3.5" />
            Chapters
            <ArrowRight aria-hidden className="size-3" />
          </Link>
        ) : null}
        {episodes ? (
          <Link
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            href={`/episodes?arc=${param}&order=oldest`}
          >
            <Tv aria-hidden className="size-3.5" />
            Episodes
            <ArrowRight aria-hidden className="size-3" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}
