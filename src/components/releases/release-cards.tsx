import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { InteractiveCard } from "@/components/fx/interactive-card";
import { formatReleaseDate } from "@/lib/release-catalog";
import { cn } from "@/lib/utils";

export type ReleaseName = {
  en?: string | null;
  jp?: string | null;
  romaji?: string | null;
};

export type ReleaseCardRow = {
  id: string;
  number: number;
  name: ReleaseName;
  release_date?: string | null;
  air_date?: string | null;
  chapter_start?: number | null;
  chapter_end?: number | null;
  arc?: {
    id: string;
    number: number | null;
    name: ReleaseName;
    type: string;
  } | null;
};

/** `?arc=` value for an arc: its canon number when it has one, else its UUID. */
export const arcParam = (arc: { id: string; number: number | null }) =>
  arc.number !== null ? String(arc.number) : arc.id;

// Like the wanted posters: pinned up by hand, slightly askew.
const REST = [-1.1, 0.7, -0.4, 0.9, -0.8, 0.5];

/** Hand-pinned tilt that straightens on hover, plus the 3D pointer tilt. */
export function Pinned({
  index,
  children,
  tilt = 6,
}: {
  index: number;
  children: ReactNode;
  tilt?: number;
}) {
  return (
    <div
      className="group h-full transition-[rotate] duration-500 [rotate:var(--rest)] hover:[rotate:0deg] focus-within:[rotate:0deg]"
      style={{ "--rest": `${REST[index % REST.length]}deg` } as CSSProperties}
    >
      <InteractiveCard spotlight={false} tilt={tilt}>
        {children}
      </InteractiveCard>
    </div>
  );
}

/** Warm light that follows the cursor (reads --mx / --my / --h from InteractiveCard). */
export function Glare({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 opacity-[var(--h,0)] mix-blend-soft-light transition-opacity duration-300",
        className,
      )}
      style={{
        background:
          "radial-gradient(circle at var(--mx,50%) var(--my,50%), rgba(255,236,190,.9) 0%, rgba(255,214,150,.35) 25%, transparent 55%)",
      }}
    />
  );
}

function ArcTag({
  arc,
  href,
  tone,
}: {
  arc: NonNullable<ReleaseCardRow["arc"]>;
  href: string;
  tone: "ink" | "dark";
}) {
  return (
    <Link
      className={cn(
        "relative z-10 inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-[0.65rem] font-medium tracking-wide transition-colors",
        tone === "ink"
          ? "border border-[#161311]/40 text-[#161311] hover:bg-[#161311] hover:text-[#fbf7ee]"
          : "bg-white/10 text-[#f3ede2] hover:bg-white/20",
      )}
      href={href}
    >
      <span className="truncate">{arc.name.en}</span>
    </Link>
  );
}

const releaseDate = (row: ReleaseCardRow) =>
  row.release_date ?? row.air_date ?? null;

/** A manga chapter as its title page: ink panels, speed lines, vertical title. */
export function ChapterPage({
  row,
  index,
  showArc,
}: {
  row: ReleaseCardRow;
  index: number;
  showArc: boolean;
}) {
  const date = releaseDate(row);
  const jp = row.name.jp;
  return (
    <Pinned index={index}>
      <article className="manga-page relative flex h-full flex-col gap-2.5 p-2.5 [container-type:inline-size]">
        <div className="relative grid aspect-[5/4] grid-cols-[1fr_auto] border-2 border-[#161311]">
          <div className="speed-lines relative overflow-hidden">
            <div className="screentone absolute -right-8 -bottom-10 size-32 rounded-full" />
            <p className="absolute top-2 left-2.5 font-mono text-[0.55rem] tracking-[0.32em]">
              CHAPTER
            </p>
            <p className="font-wanted absolute bottom-1.5 left-2 leading-none tabular-nums text-[clamp(2rem,24cqw,3.4rem)]">
              {row.number}
            </p>
          </div>
          <div className="flex w-[clamp(1.9rem,17cqw,2.6rem)] flex-col items-center gap-2 overflow-hidden border-l-2 border-[#161311] bg-[#fbf7ee] py-2">
            {jp ? (
              <span
                className="font-kana min-h-0 flex-1 overflow-hidden leading-none tracking-[0.08em] [text-orientation:upright] [writing-mode:vertical-rl] text-[clamp(0.75rem,7.5cqw,1.05rem)]"
                lang="ja"
              >
                {jp}
              </span>
            ) : (
              <span className="flex-1" />
            )}
            <span
              className="font-kana shrink-0 bg-[#161311] px-0.5 py-1 leading-none text-[#fbf7ee] [writing-mode:vertical-rl] text-[0.6rem]"
              lang="ja"
            >
              第{row.number}話
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1 px-0.5">
          <h2 className="font-display line-clamp-2 text-[0.95rem] leading-snug font-semibold text-balance">
            {row.name.en}
          </h2>
          {row.name.romaji ? (
            <p className="truncate text-[0.7rem] text-[#161311]/60 italic">
              {row.name.romaji}
            </p>
          ) : null}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 border-t border-dashed border-[#161311]/25 pt-1.5">
            {date ? (
              <time
                className="font-mono text-[0.6rem] tracking-[0.12em] text-[#161311]/70 uppercase"
                dateTime={date}
              >
                WSJ · {formatReleaseDate(date)}
              </time>
            ) : null}
            {showArc && row.arc ? (
              <ArcTag
                arc={row.arc}
                href={`/chapters?arc=${arcParam(row.arc)}&order=oldest`}
                tone="ink"
              />
            ) : null}
          </div>
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}

/** Cover colour per volume: hues walk the wheel so neighbours differ. */
function volumeColor(n: number): string {
  return `oklch(0.56 0.13 ${(n * 47) % 360})`;
}

/** A manga volume as a tankōbon: coloured cover, spine and page block. */
export function VolumeCover({
  row,
  index,
  chaptersHref,
}: {
  row: ReleaseCardRow;
  index: number;
  chaptersHref?: string;
}) {
  const date = releaseDate(row);
  const { chapter_start: start, chapter_end: end } = row;
  return (
    <Pinned index={index} tilt={8}>
      <article
        className="tankobon relative flex aspect-[2/3] h-full overflow-hidden [container-type:inline-size]"
        style={{ "--cover": volumeColor(row.number) } as CSSProperties}
      >
        <div className="tankobon-spine flex w-[13%] shrink-0 flex-col items-center justify-between py-2.5">
          <span className="font-wanted tankobon-logo leading-none tracking-[0.18em] [writing-mode:vertical-rl] text-[clamp(0.5rem,5cqw,0.7rem)]">
            ONE PIECE
          </span>
          <span className="font-wanted leading-none tabular-nums text-[clamp(0.7rem,7cqw,1rem)]">
            {row.number}
          </span>
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col gap-2 p-3 pr-5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grain-overlay opacity-60 mix-blend-overlay"
          />
          <div className="relative flex items-start justify-between gap-2">
            <p className="font-wanted tankobon-logo leading-[0.9] text-[clamp(1.1rem,15cqw,1.9rem)]">
              ONE
              <br />
              PIECE
            </p>
            <span className="flex size-[clamp(2.2rem,22cqw,3rem)] shrink-0 flex-col items-center justify-center rounded-full bg-[#fff4d6] text-[#2a1a0e] shadow-[0_2px_0_rgba(0,0,0,0.35)]">
              <span className="font-mono text-[0.45rem] tracking-[0.2em]">
                VOL.
              </span>
              <span className="font-wanted leading-none tabular-nums text-[clamp(0.8rem,8.5cqw,1.15rem)]">
                {row.number}
              </span>
            </span>
          </div>

          {row.name.jp ? (
            <p
              className="font-kana relative mt-1 line-clamp-2 leading-tight text-[#fff4d6] [text-shadow:0_1px_0_rgba(0,0,0,0.4)] text-[clamp(0.7rem,7cqw,0.95rem)]"
              lang="ja"
            >
              {row.name.jp}
            </p>
          ) : null}

          <h2 className="font-display relative mt-auto line-clamp-3 leading-tight font-semibold text-balance [text-shadow:0_1px_2px_rgba(0,0,0,0.45)] text-[clamp(0.85rem,8.5cqw,1.15rem)]">
            {row.name.en}
          </h2>

          <div className="relative flex flex-wrap items-center justify-between gap-1.5 border-t border-white/25 pt-1.5 text-[0.62rem]">
            {start && end ? (
              chaptersHref ? (
                <Link
                  className="relative z-10 rounded-full bg-black/25 px-2 py-0.5 font-medium tabular-nums hover:bg-black/40"
                  href={chaptersHref}
                >
                  Ch. {start}–{end}
                </Link>
              ) : (
                <span className="tabular-nums">
                  Ch. {start}–{end}
                </span>
              )
            ) : null}
            {date ? (
              <time
                className="font-mono tracking-wide opacity-85"
                dateTime={date}
              >
                {formatReleaseDate(date)}
              </time>
            ) : null}
          </div>
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}

/** An anime episode as a broadcast screen in a dark bezel. */
export function EpisodeScreen({
  row,
  index,
  showArc,
}: {
  row: ReleaseCardRow;
  index: number;
  showArc: boolean;
}) {
  const date = releaseDate(row);
  return (
    <Pinned index={index} tilt={5}>
      <article className="tv-bezel relative flex h-full flex-col gap-3 p-2.5 pb-3.5 [container-type:inline-size]">
        <div className="tv-screen relative aspect-video overflow-hidden">
          <div
            aria-hidden
            className="tv-glow absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,oklch(0.8_0.12_85/0.25),transparent_60%)] opacity-0 transition-opacity duration-500"
          />
          <span
            className="font-kana absolute top-2 left-2.5 text-[0.7rem] text-white/80"
            lang="ja"
          >
            第{row.number}話
          </span>
          {date ? (
            <time
              className="absolute top-2 right-2.5 flex items-center gap-1.5 rounded-full bg-black/35 px-2 py-0.5 font-mono text-[0.55rem] tracking-[0.14em] text-white/85 uppercase"
              dateTime={date}
            >
              <span className="size-1.5 rounded-full bg-[#e5483b] shadow-[0_0_6px_#e5483b]" />
              {formatReleaseDate(date)}
            </time>
          ) : null}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-[0.55rem] tracking-[0.4em] text-white/70">
              EPISODE
            </span>
            <span className="font-wanted tv-number leading-none tabular-nums text-[clamp(2.2rem,22cqw,3.6rem)]">
              {row.number}
            </span>
          </div>
          <div aria-hidden className="tv-scanlines absolute inset-0" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(ellipse_at_50%_50%,transparent_55%,rgba(0,0,0,0.45))]"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1 px-1.5">
          <h2 className="line-clamp-2 text-[0.9rem] leading-snug font-semibold text-balance">
            {row.name.en}
          </h2>
          {row.name.jp ? (
            <p className="truncate text-[0.7rem] text-white/55" lang="ja">
              {row.name.jp}
            </p>
          ) : null}
          <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
            {showArc && row.arc ? (
              <ArcTag
                arc={row.arc}
                href={`/episodes?arc=${arcParam(row.arc)}&order=oldest`}
                tone="dark"
              />
            ) : (
              <span />
            )}
            <span aria-hidden className="flex shrink-0 gap-1.5">
              <span className="size-2 rounded-full bg-white/15" />
              <span className="size-2 rounded-full bg-white/15" />
            </span>
          </div>
        </div>
      </article>
    </Pinned>
  );
}

/** A film as a theatre ticket with a perforated stub. */
export function MovieTicket({
  row,
  index,
}: {
  row: ReleaseCardRow;
  index: number;
}) {
  const date = releaseDate(row);
  return (
    <Pinned index={index} tilt={6}>
      <article className="movie-ticket relative flex h-full min-h-48 [container-type:inline-size]">
        <div className="movie-ticket-body relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="movie-ticket-band h-2.5 shrink-0" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grain-overlay opacity-60 mix-blend-multiply"
          />
          <div className="relative flex flex-1 flex-col gap-1.5 p-4">
            <p className="font-mono text-[0.55rem] tracking-[0.3em] text-[#a3261d]">
              THEATRICAL RELEASE
            </p>
            <h2 className="font-display text-lg leading-tight font-semibold text-balance">
              {row.name.en}
            </h2>
            {row.name.jp ? (
              <p
                className="font-kana truncate text-[0.75rem] text-[#2a1712]/70"
                lang="ja"
              >
                {row.name.jp}
              </p>
            ) : null}
            <dl className="mt-auto grid grid-cols-2 gap-2 border-t border-dashed border-[#2a1712]/25 pt-2 text-[0.6rem]">
              <div>
                <dt className="font-mono tracking-[0.2em] text-[#2a1712]/55">
                  PREMIERE
                </dt>
                <dd className="font-medium">
                  {date ? (
                    <time dateTime={date}>{formatReleaseDate(date)}</time>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-mono tracking-[0.2em] text-[#2a1712]/55">
                  SCREEN
                </dt>
                <dd className="font-medium">Japan</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="movie-ticket-stub relative flex w-[clamp(4.5rem,26cqw,6rem)] shrink-0 flex-col items-center justify-center gap-1 py-3">
          <span className="font-mono text-[0.5rem] tracking-[0.3em] text-[#a3261d]">
            FILM
          </span>
          <span className="font-wanted leading-none tabular-nums text-[clamp(1.8rem,14cqw,2.6rem)]">
            {row.number}
          </span>
          {date ? (
            <span className="font-mono text-[0.6rem] tracking-[0.2em]">
              {date.slice(0, 4)}
            </span>
          ) : null}
          <span className="mt-1 rotate-[-8deg] border border-[#a3261d]/70 px-1.5 font-mono text-[0.45rem] tracking-[0.2em] text-[#a3261d]">
            ADMIT ONE
          </span>
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}
