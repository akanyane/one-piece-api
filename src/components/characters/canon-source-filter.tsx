import Link from "next/link";
import type { CSSProperties } from "react";

import { SOURCE_META } from "@/components/characters/character-source";
import {
  type AgeBand,
  buildCharactersListHref,
  type CanonFilter,
  CHARACTER_SOURCES,
  type CharacterSource,
  type HakiKind,
} from "@/lib/characters-catalog-url";
import { cn } from "@/lib/utils";

export type SourceCounts = {
  canon: number;
  nonCanon: number;
  sources: Record<CharacterSource, number>;
};

const nf = new Intl.NumberFormat("en-US");

/**
 * Canon / non-canon switch with a sliding marker, and once non-canon
 * characters are in view, a strip showing how they split by source plus
 * one chip per source. Every option is a plain link, so it works without JS
 * and the marker slides on client navigation.
 */
export function CanonSourceFilter({
  q,
  ageBand,
  haki,
  debutArc,
  race,
  canon,
  source,
  limit,
  counts,
}: {
  q: string;
  ageBand: AgeBand;
  haki?: HakiKind;
  debutArc?: string;
  race?: string;
  canon?: CanonFilter;
  source?: CharacterSource;
  limit: number;
  /** Missing when the counts couldn't be loaded: the filter still works. */
  counts: SourceCounts | null;
}) {
  const href = (next: { canon?: CanonFilter; source?: CharacterSource }) =>
    buildCharactersListHref({
      page: 1,
      limit,
      q,
      ageBand,
      haki,
      debutArc,
      race,
      ...next,
    });

  // A source implies non-canon.
  const mode: CanonFilter | undefined = source ? false : canon;
  const options = [
    {
      value: undefined,
      label: "Canon",
      kanji: "原作",
      count: counts?.canon,
      hint: "The manga",
    },
    {
      value: false as const,
      label: "Non-canon",
      kanji: "番外",
      count: counts?.nonCanon,
      hint: "Movies, filler, games, novels, stage",
    },
    {
      value: "all" as const,
      label: "All",
      kanji: "全部",
      count: counts ? counts.canon + counts.nonCanon : undefined,
      hint: "Both",
    },
  ];
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === mode),
  );
  const showSources = mode !== undefined;
  const sources = CHARACTER_SOURCES.filter(
    (s) => !counts || counts.sources[s] > 0,
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[0.65rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
        Canon
      </p>

      <nav
        aria-label="Canon or non-canon characters"
        className="relative grid w-full max-w-xl grid-cols-3 rounded-2xl border border-border/80 bg-card/80 p-1 shadow-sm backdrop-blur-md"
        style={{ "--i": activeIndex } as CSSProperties}
      >
        {/* The marker under the active option. */}
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] translate-x-[calc(var(--i)*100%)] rounded-xl bg-primary shadow-md transition-transform duration-500 ease-[cubic-bezier(.2,.9,.25,1.15)] motion-reduce:transition-none"
        />
        {options.map((o, i) => {
          const active = i === activeIndex;
          return (
            <Link
              aria-current={active ? "true" : undefined}
              className={cn(
                "relative z-10 flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-center transition-colors duration-300",
                "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                active
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              href={href({ canon: o.value })}
              key={o.label}
              scroll={false}
              title={o.hint}
            >
              <span className="flex items-baseline gap-1.5">
                <span
                  className="font-kana text-[0.7rem] opacity-70 max-sm:hidden"
                  lang="ja"
                >
                  {o.kanji}
                </span>
                <span className="text-sm font-medium">{o.label}</span>
              </span>
              {o.count !== undefined ? (
                <span className="font-mono text-[0.65rem] tabular-nums opacity-75">
                  {nf.format(o.count)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {showSources ? (
        <div className="home-animate-rise flex flex-col gap-2.5">
          {counts && counts.nonCanon > 0 ? (
            // How the non-canon set splits by source, in each source's ink.
            <div
              aria-hidden
              className="flex h-1.5 w-full max-w-xl gap-px overflow-hidden rounded-full bg-border/60"
            >
              {sources.map((s) => (
                <span
                  className={cn(
                    "h-full transition-opacity duration-300",
                    source && source !== s && "opacity-25",
                  )}
                  data-nc-source={s}
                  key={s}
                  style={{
                    flexGrow: counts.sources[s],
                    background: "var(--nc-ink-ui)",
                  }}
                  title={`${SOURCE_META[s].label}: ${counts.sources[s]}`}
                />
              ))}
            </div>
          ) : null}

          <ul className="-mx-1 flex gap-1.5 overflow-x-auto overflow-y-hidden px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden">
            <li className="shrink-0">
              <SourceChip
                active={!source && mode === false}
                count={counts?.nonCanon}
                href={href({ canon: false })}
                label="Every source"
              />
            </li>
            {sources.map((s) => {
              const meta = SOURCE_META[s];
              const active = source === s;
              return (
                <li className="shrink-0" key={s}>
                  <SourceChip
                    active={active}
                    count={counts?.sources[s]}
                    href={href({
                      source: active ? undefined : s,
                      canon: false,
                    })}
                    icon={meta.icon}
                    label={meta.label}
                    source={s}
                    title={meta.hint}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function SourceChip({
  active,
  href,
  label,
  count,
  icon: Icon,
  source,
  title,
}: {
  active: boolean;
  href: string;
  label: string;
  count?: number;
  icon?: (typeof SOURCE_META)[CharacterSource]["icon"];
  source?: CharacterSource;
  title?: string;
}) {
  return (
    <Link
      aria-current={active ? "true" : undefined}
      className={cn(
        "group/chip inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-200",
        "focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        source
          ? active
            ? "border-[var(--nc-ink-ui)] bg-[color-mix(in_oklab,var(--nc-ink-ui)_16%,transparent)] text-[var(--nc-ink-ui)] shadow-[0_0_0_3px_color-mix(in_oklab,var(--nc-ink-ui)_18%,transparent)]"
            : "border-border/80 bg-card/80 text-foreground hover:border-[color-mix(in_oklab,var(--nc-ink-ui)_60%,transparent)] hover:text-[var(--nc-ink-ui)]"
          : active
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border/80 bg-card/80 text-foreground hover:border-primary/60",
      )}
      data-nc-source={source}
      href={href}
      scroll={false}
      title={title}
    >
      {Icon ? (
        <Icon
          aria-hidden
          className="size-3.5 text-[var(--nc-ink-ui)] transition-transform duration-300 group-hover/chip:-rotate-6 group-hover/chip:scale-110"
        />
      ) : null}
      {label}
      {count !== undefined ? (
        <span className="font-mono text-[0.65rem] tabular-nums opacity-60">
          {nf.format(count)}
        </span>
      ) : null}
    </Link>
  );
}
