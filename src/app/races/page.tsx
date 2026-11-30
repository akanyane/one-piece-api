import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { RacePlate, type RaceRow } from "@/components/races/race-plate";
import { JsonLd } from "@/components/seo/json-ld";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getRaceGuide } from "@/lib/data";
import { cn } from "@/lib/utils";

const TITLE = "Races";
const DESCRIPTION =
  "The races and tribes of One Piece — Fish-Men, Minks, Giants, Lunarians and more — with their homelands, traits and members.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/races" },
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

export default async function RacesPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind } = await searchParams;
  const view =
    kind === "artificial"
      ? "artificial"
      : kind === "natural"
        ? "natural"
        : "all";

  let races: RaceRow[] | null = null;
  try {
    races = (await getRaceGuide()) as unknown as RaceRow[];
  } catch {
    races = null;
  }
  const shown = races?.filter((r) => view === "all" || r.kind === view) ?? [];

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
        <div className="mb-8 max-w-2xl space-y-3">
          <p className="font-display text-[0.7rem] font-medium tracking-[0.28em] text-primary uppercase">
            Grand Line · Field guide
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-balance text-foreground md:text-4xl">
            Races
          </h1>
          <p className="text-pretty text-sm/relaxed text-muted-foreground md:text-base/relaxed">
            {DESCRIPTION} Also at{" "}
            <a
              className="font-mono text-[0.8125rem] text-foreground/90 underline-offset-4 hover:underline"
              href="/api/races"
            >
              /api/races
            </a>
            .
          </p>
        </div>

        <nav aria-label="Race kind" className="mb-8 flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All", "/races"],
              ["natural", "Natural · 天然", "/races?kind=natural"],
              ["artificial", "Artificial · 人造", "/races?kind=artificial"],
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

        {races === null ? (
          <Card className="border-destructive/30 bg-card/90">
            <CardHeader>
              <CardTitle>Could not load races</CardTitle>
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
                itemListElement: shown.map((race, index) => ({
                  "@type": "ListItem",
                  position: index + 1,
                  item: { "@type": "Thing", name: race.name.en },
                })),
              }}
            />
            <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((race, i) => (
                <li key={race.id}>
                  <Reveal className="h-full" index={i}>
                    <RacePlate index={i} race={race} />
                  </Reveal>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
