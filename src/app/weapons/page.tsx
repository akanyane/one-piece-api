import { Search, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/fx/reveal";
import { PageBackdrop } from "@/components/layout/page-backdrop";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ReleasePagination } from "@/components/releases/release-pagination";
import { JsonLd } from "@/components/seo/json-ld";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CATEGORY_LABEL,
  Hanko,
  WeaponCertificate,
  type WeaponRow,
} from "@/components/weapons/weapon-certificate";
import { parseWeaponFilters } from "@/lib/api-weapon-params";
import { parseNameQuery } from "@/lib/characters-catalog-url";
import { getWeapons } from "@/lib/data";
import { cn } from "@/lib/utils";

const TITLE = "Weapons";
const DESCRIPTION =
  "The swords, spears and guns of One Piece, with the famous blade grades and who wields each one.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/weapons" },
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

const LIMIT = 24;
const CATEGORIES = ["blade", "polearm", "projectile", "other"] as const;
const GRADES = [
  ["supreme", "Supreme", "最上大業物"],
  ["great", "Great", "大業物"],
  ["skillful", "Skillful", "良業物"],
  ["grade", "Grade", "業物"],
] as const;

type State = { page: number; q?: string; category?: string; grade?: string };

function href(state: State) {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.category) p.set("category", state.category);
  if (state.grade) p.set("grade", state.grade);
  if (state.page > 1) p.set("page", String(state.page));
  const qs = p.toString();
  return `/weapons${qs ? `?${qs}` : ""}`;
}

export default async function WeaponsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    category?: string;
    grade?: string;
  }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page) || 1));
  const q = parseNameQuery(sp.q);
  // Same parsing as the API; a bad value just means no filter here.
  const parsed = parseWeaponFilters(
    new URLSearchParams({
      ...(sp.category ? { category: sp.category } : {}),
      ...(sp.grade ? { grade: sp.grade } : {}),
    }),
  );
  const filters = "filters" in parsed ? parsed.filters : {};
  const gradeKey = GRADES.find(
    ([, label]) => filters.grade?.startsWith(label) ?? false,
  )?.[0];
  const state: State = {
    page,
    q,
    category: filters.category,
    grade: filters.grade ? (gradeKey ?? "grade") : undefined,
  };

  let result: { data: WeaponRow[]; count: number } | null = null;
  try {
    const { data, count } = await getWeapons({
      page,
      limit: LIMIT,
      q,
      ...filters,
    });
    result = { data: data as unknown as WeaponRow[], count };
  } catch {
    result = null;
  }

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
            Grand Line · Arsenal
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-balance text-foreground md:text-4xl">
            Weapons
          </h1>
          <p className="text-pretty text-sm/relaxed text-muted-foreground md:text-base/relaxed">
            {DESCRIPTION} Each one comes with its appraisal certificate. Also at{" "}
            <a
              className="font-mono text-[0.8125rem] text-foreground/90 underline-offset-4 hover:underline"
              href="/api/weapons"
            >
              /api/weapons
            </a>
            .
          </p>
        </div>

        <div className="mb-6 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <search className="w-full sm:max-w-sm">
              <form action="/weapons" className="relative w-full">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  aria-label="Search weapons"
                  className="h-10 w-full rounded-full border border-border/80 bg-card/85 pr-10 pl-10 text-sm shadow-sm backdrop-blur-md outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  defaultValue={q}
                  name="q"
                  placeholder="Search weapons…"
                  type="search"
                />
                {state.category ? (
                  <input name="category" type="hidden" value={state.category} />
                ) : null}
                {state.grade ? (
                  <input name="grade" type="hidden" value={state.grade} />
                ) : null}
                {q ? (
                  <Link
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    href={href({ ...state, page: 1, q: undefined })}
                  >
                    <X aria-hidden className="size-3.5" />
                  </Link>
                ) : null}
              </form>
            </search>
            <nav aria-label="Weapon kind" className="flex flex-wrap gap-1.5">
              {[undefined, ...CATEGORIES].map((c) => (
                <Link
                  aria-current={state.category === c ? "page" : undefined}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    state.category === c
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/80 bg-card/85 text-muted-foreground hover:text-foreground",
                  )}
                  href={href({ ...state, page: 1, category: c })}
                  key={c ?? "all"}
                >
                  {c ? `${CATEGORY_LABEL[c]}s` : "All"}
                </Link>
              ))}
            </nav>
          </div>

          {/* The famous blade grades, as seals: click one to filter. */}
          <nav
            aria-label="Blade grade"
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card/60 p-3 backdrop-blur-md"
          >
            <span className="mr-1 text-[0.65rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
              Blade grade
            </span>
            {GRADES.map(([key, label, kanji]) => {
              const active = state.grade === key;
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group/grade flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors",
                    active
                      ? "border-[#b42a1f]/50 bg-[#b42a1f]/10"
                      : "border-transparent hover:bg-accent",
                  )}
                  href={href({
                    ...state,
                    page: 1,
                    grade: active ? undefined : key,
                  })}
                  key={key}
                >
                  <Hanko
                    className="!h-auto !w-auto px-1 py-1 text-[0.6rem] [writing-mode:horizontal-tb]"
                    text={kanji}
                  />
                  <span className="text-xs font-medium text-foreground">
                    {label}
                  </span>
                </Link>
              );
            })}
            {state.grade ? (
              <Link
                className="ml-auto rounded-full px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                href={href({ ...state, page: 1, grade: undefined })}
              >
                Any grade
              </Link>
            ) : null}
          </nav>
        </div>

        {result === null ? (
          <Card className="border-destructive/30 bg-card/90">
            <CardHeader>
              <CardTitle>Could not load weapons</CardTitle>
              <CardDescription>
                The API did not return data. Try again in a moment.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : result.data.length === 0 ? (
          <Card className="bg-card/90">
            <CardHeader>
              <CardTitle>No weapons match</CardTitle>
              <CardDescription>
                Try another name, or{" "}
                <Link className="text-primary underline" href="/weapons">
                  clear the filters
                </Link>
                .
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <>
            <JsonLd
              data={{
                "@context": "https://schema.org",
                "@type": "ItemList",
                itemListElement: result.data.map((w, index) => ({
                  "@type": "ListItem",
                  position: (page - 1) * LIMIT + index + 1,
                  item: { "@type": "Thing", name: w.name.en },
                })),
              }}
            />
            <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {result.data.map((weapon, i) => (
                <li key={weapon.id}>
                  <Reveal className="h-full" index={i}>
                    <WeaponCertificate index={i} weapon={weapon} />
                  </Reveal>
                </li>
              ))}
            </ul>
            {result.count > LIMIT || page > 1 ? (
              <div className="mt-10">
                <ReleasePagination
                  count={result.count}
                  href={(p) => href({ ...state, page: p })}
                  limit={LIMIT}
                  limits={[LIMIT]}
                  noun={["weapon", "weapons"]}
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
