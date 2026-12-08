import { Search } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  type AgeBand,
  buildCharactersListHref,
  type CanonFilter,
  type HakiKind,
} from "@/lib/characters-catalog-url";
import { cn } from "@/lib/utils";

const AGE_OPTIONS: { band: AgeBand; label: string }[] = [
  { band: "all", label: "All ages" },
  { band: "0-12", label: "0–12" },
  { band: "13-17", label: "13–17" },
  { band: "18-29", label: "18–29" },
  { band: "30-59", label: "30–59" },
  { band: "60+", label: "60+" },
];

/** Canon is the default and stays out of the URL. */
const CANON_OPTIONS: { value: CanonFilter | undefined; label: string }[] = [
  { value: undefined, label: "Canon" },
  { value: false, label: "Non-canon" },
  { value: "all", label: "Both" },
];

/** The three kinds, as they're written in Japanese: "color of …". */
const HAKI_OPTIONS: { kind: HakiKind; label: string; kanji: string }[] = [
  { kind: "observation", label: "Observation", kanji: "見聞色" },
  { kind: "armament", label: "Armament", kanji: "武装色" },
  { kind: "conquerors", label: "Conqueror's", kanji: "覇王色" },
];

export function CharactersCatalogToolbar({
  q,
  ageBand,
  haki,
  debutArc,
  race,
  canon,
  limit,
}: {
  q: string;
  ageBand: AgeBand;
  haki?: HakiKind;
  /** Kept on every link so the debut filter survives other filter changes. */
  debutArc?: string;
  /** Race slug, kept on every link like debutArc. */
  race?: string;
  /** Undefined: canon only. */
  canon?: CanonFilter;
  limit: number;
}) {
  const hasFilters =
    Boolean(q) || ageBand !== "all" || Boolean(haki) || canon !== undefined;
  const clearHref = buildCharactersListHref({
    page: 1,
    limit,
    q: "",
    ageBand: "all",
  });

  return (
    <div className="mb-8 flex flex-col gap-4 md:mb-10">
      <search>
        <form
          action="/characters"
          className="flex flex-col gap-3 sm:flex-row sm:items-stretch"
          method="get"
        >
          <input name="page" type="hidden" value="1" />
          <input name="limit" type="hidden" value={limit} />
          {ageBand !== "all" ? (
            <input name="ageBand" type="hidden" value={ageBand} />
          ) : null}
          {haki ? <input name="haki" type="hidden" value={haki} /> : null}
          {debutArc ? (
            <input name="debutArc" type="hidden" value={debutArc} />
          ) : null}
          {race ? <input name="race" type="hidden" value={race} /> : null}
          {canon !== undefined ? (
            <input name="canon" type="hidden" value={String(canon)} />
          ) : null}
          <div className="relative min-w-0 flex-1">
            <label className="sr-only" htmlFor="character-search">
              Search by name
            </label>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className={cn(
                "h-10 w-full rounded-full border border-border/80 bg-card/90 py-2 pr-3 pl-10 text-sm shadow-sm backdrop-blur-md",
                "placeholder:text-muted-foreground",
                "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              )}
              defaultValue={q}
              enterKeyHint="search"
              id="character-search"
              maxLength={120}
              name="q"
              placeholder="Search by name (en / jp / romaji)…"
              type="search"
            />
          </div>
          <Button
            className="h-10 shrink-0 rounded-full px-5 sm:w-auto"
            type="submit"
            variant="secondary"
          >
            Search
          </Button>
        </form>
      </search>

      <div className="flex flex-col gap-2">
        <p className="text-[0.65rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          Age
        </p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto overflow-y-hidden px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {AGE_OPTIONS.map(({ band, label }) => {
            const active = ageBand === band;
            const href = buildCharactersListHref({
              page: 1,
              limit,
              q,
              ageBand: band,
              haki,
              debutArc,
              race,
              canon,
            });
            return (
              <Button
                key={band}
                className="shrink-0 rounded-full"
                nativeButton={false}
                render={<Link href={href} scroll={false} />}
                size="sm"
                variant={active ? "default" : "outline"}
              >
                {label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[0.65rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          Haki
        </p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto overflow-y-hidden px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {HAKI_OPTIONS.map(({ kind, label, kanji }) => {
            const active = haki === kind;
            const href = buildCharactersListHref({
              page: 1,
              limit,
              q,
              ageBand,
              haki: active ? undefined : kind,
              debutArc,
              race,
              canon,
            });
            return (
              <Button
                aria-pressed={active}
                className="shrink-0 gap-1.5 rounded-full"
                key={kind}
                nativeButton={false}
                render={<Link href={href} scroll={false} />}
                size="sm"
                variant={active ? "default" : "outline"}
              >
                <span className="font-kana text-[0.8rem]" lang="ja">
                  {kanji}
                </span>
                {label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[0.65rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
          Source
        </p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto overflow-y-hidden px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CANON_OPTIONS.map(({ value, label }) => {
            const active = canon === value;
            const href = buildCharactersListHref({
              page: 1,
              limit,
              q,
              ageBand,
              haki,
              debutArc,
              race,
              canon: value,
            });
            return (
              <Button
                aria-pressed={active}
                className="shrink-0 rounded-full"
                key={label}
                nativeButton={false}
                render={<Link href={href} scroll={false} />}
                size="sm"
                variant={active ? "default" : "outline"}
              >
                {label}
              </Button>
            );
          })}
        </div>
      </div>

      {hasFilters ? (
        <p className="text-center text-sm text-muted-foreground sm:text-left">
          <Button
            className="h-auto rounded-full px-3 py-1 text-[0.8125rem] font-normal"
            nativeButton={false}
            render={<Link href={clearHref} />}
            variant="link"
          >
            Clear filters
          </Button>
        </p>
      ) : null}
    </div>
  );
}
