import { MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Glare, Pinned } from "@/components/releases/release-cards";
import { displayCharacterName } from "@/lib/character-name";
import { cn } from "@/lib/utils";

export type RaceRow = {
  id: string;
  slug: string;
  name: { en?: string | null; jp?: string | null; romaji?: string | null };
  kind: "natural" | "artificial";
  homeland: string | null;
  features: string | null;
  first_chapter: number | null;
  first_episode: number | null;
  memberCount: number;
  specimens: { id: string; name: unknown; image_url: string | null }[];
};

// Pinned photos sit a little crooked, each at its own angle.
const PHOTO_TILT = [-5, 3, -2, 4];

/** A race as a plate from a naturalist's field guide. */
export function RacePlate({ race, index }: { race: RaceRow; index: number }) {
  const traits = (race.features ?? "")
    .split(/;\s*/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3);
  const natural = race.kind === "natural";

  return (
    <Pinned index={index} tilt={5}>
      <article className="field-guide relative flex h-full flex-col gap-3 py-4 pr-4 pl-11 [container-type:inline-size]">
        <header className="flex items-start justify-between gap-2">
          <p className="font-mono text-[0.52rem] tracking-[0.24em] text-[#263022]/55 uppercase">
            Field notes ·{" "}
            <span className="font-kana tracking-[0.1em]" lang="ja">
              博物誌
            </span>
          </p>
          <span
            className={cn(
              "font-kana -rotate-[8deg] border-2 px-1.5 py-0.5 text-[0.7rem] leading-none mix-blend-multiply",
              natural
                ? "border-[#3f6b34]/70 text-[#3f6b34]"
                : "border-[#4a5a78]/70 text-[#4a5a78]",
            )}
            lang="ja"
            title={natural ? "Natural race" : "Artificial race"}
          >
            {natural ? "天然" : "人造"}
          </span>
        </header>

        <div className="min-w-0">
          <h2 className="font-wanted leading-[1.05] tracking-[0.02em] text-balance uppercase text-[clamp(1.05rem,9cqw,1.45rem)]">
            {race.name.en}
          </h2>
          {race.name.jp ? (
            <p
              className="font-kana mt-0.5 truncate text-xs text-[#263022]/65"
              lang="ja"
            >
              {race.name.jp}
              {race.name.romaji ? (
                <span className="ml-1.5 font-sans italic">
                  {race.name.romaji}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        {/* Specimens: member portraits pinned to the page. */}
        {race.specimens.length > 0 ? (
          <ul className="flex gap-2.5 py-1">
            {race.specimens.slice(0, 4).map((s, i) => (
              <li
                className="specimen-photo relative w-[22%] shrink-0 p-1 pb-1.5"
                key={s.id}
                style={{ rotate: `${PHOTO_TILT[i % PHOTO_TILT.length]}deg` }}
              >
                <span
                  aria-hidden
                  className="specimen-pin absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full"
                />
                <div className="relative aspect-square overflow-hidden bg-[#e9e1c4]">
                  {s.image_url ? (
                    <Image
                      alt={displayCharacterName(s.name)}
                      className="object-cover object-top sepia-[0.25]"
                      fill
                      sizes="80px"
                      src={s.image_url}
                    />
                  ) : null}
                </div>
                <p className="mt-1 truncate text-center font-mono text-[0.45rem] tracking-wide text-[#263022]/70 uppercase">
                  {displayCharacterName(s.name)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-2 font-mono text-[0.6rem] tracking-[0.18em] text-[#263022]/50 uppercase">
            No specimens on record
          </p>
        )}

        {traits.length > 0 ? (
          <ul className="space-y-0.5 text-[0.72rem] leading-snug">
            {traits.map((t) => (
              <li className="flex gap-1.5" key={t}>
                <span aria-hidden className="text-[#b03a2e]">
                  ✦
                </span>
                <span className="min-w-0">{t}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#263022]/25 pt-2 text-[0.7rem]">
          <span className="flex min-w-0 items-center gap-1 text-[#263022]/75">
            {race.homeland ? (
              <>
                <MapPin aria-hidden className="size-3 shrink-0" />
                <span className="truncate">{race.homeland}</span>
              </>
            ) : race.first_chapter !== null ? (
              <span className="font-mono text-[0.6rem] tracking-[0.14em] uppercase">
                First seen ch. {race.first_chapter}
              </span>
            ) : null}
          </span>
          {race.memberCount > 0 ? (
            <Link
              className="relative z-10 shrink-0 rounded-full border border-[#263022]/35 px-2 py-0.5 font-mono text-[0.58rem] tracking-[0.14em] uppercase transition-colors hover:bg-[#263022] hover:text-[#f5f0dc]"
              href={`/characters?race=${race.slug}`}
            >
              {race.memberCount.toLocaleString("en-US")}{" "}
              {race.memberCount === 1 ? "specimen" : "specimens"} →
            </Link>
          ) : null}
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}
