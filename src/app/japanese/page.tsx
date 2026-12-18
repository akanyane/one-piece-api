import type { Metadata } from "next";

import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { JsonLd } from "@/components/seo/json-ld";
import { VocabularyExplorer } from "@/components/vocabulary/vocabulary-explorer";
import { cn } from "@/lib/utils";
import { VOCABULARY } from "@/lib/vocabulary";

const TITLE = "Learn Japanese with One Piece";
const DESCRIPTION = `${VOCABULARY.length} Japanese words from One Piece, with readings, meanings and where each one appears in the series.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/japanese" },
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

export default function JapanesePage() {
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
        <div className="mb-10 max-w-2xl space-y-3">
          <p className="font-display text-[0.7rem] font-medium tracking-[0.28em] text-primary uppercase">
            Grand Line · Japanese
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-balance text-foreground md:text-4xl">
            {TITLE}
          </h1>
          <p className="text-pretty text-sm/relaxed text-muted-foreground md:text-base/relaxed">
            {DESCRIPTION} Mark the ones you know or practice them one by one.
            Your progress stays in this browser.
          </p>
        </div>

        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "DefinedTermSet",
            name: TITLE,
            description: DESCRIPTION,
            hasDefinedTerm: VOCABULARY.map((w) => ({
              "@type": "DefinedTerm",
              name: w.word,
              alternateName: w.romaji,
              description: w.meaning,
            })),
          }}
        />

        <VocabularyExplorer />

        <p className="mt-12 text-xs/relaxed text-muted-foreground">
          Readings and meanings checked against{" "}
          <a
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="https://www.edrdg.org/jmdict/j_jmdict.html"
            rel="noreferrer"
            target="_blank"
          >
            JMdict
          </a>
          , © EDRDG,{" "}
          <a
            className="font-medium text-primary underline-offset-4 hover:underline"
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            rel="noreferrer"
            target="_blank"
          >
            CC BY-SA 4.0
          </a>
          . Levels are our own estimate.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
