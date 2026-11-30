import Link from "next/link";
import type { CSSProperties } from "react";

import { Glare, Pinned } from "@/components/releases/release-cards";
import {
  displayCharacterName,
  subtitleCharacterName,
} from "@/lib/character-name";
import { cn } from "@/lib/utils";
import type { Tables } from "@/supabase/database.types";

export type ApiAffiliationRow = Tables<"affiliations"> & {
  memberCount: number;
};

type FlagKind = "pirates" | "government" | "revolution" | "banner";

/** Which flag a faction flies, from its name. */
export function flagKind(name: string): FlagKind {
  if (/revolution/i.test(name)) return "revolution";
  if (/pirates?\b|crew\b|buggy's delivery/i.test(name)) return "pirates";
  if (
    /marine|navy|world government|world nobles?|cp[\s-]?\d|cipher pol|celestial|holy knights|knights of god|pacifista|\bg-\d|headquarters|impel down|warlords|seraphim|five elders/i.test(
      name,
    )
  )
    return "government";
  return "banner";
}

/** Stable hue per faction name, so a banner keeps its colour. */
function hue(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** Skull and crossbones, the generic Jolly Roger. */
function JollyRoger() {
  return (
    <svg aria-hidden="true" className="h-[36cqw] w-auto" viewBox="0 0 100 100">
      <g fill="#f4efe6">
        <path
          d="M18 70 L82 30 M18 30 L82 70"
          stroke="#f4efe6"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <circle cx="14" cy="27" r="7" />
        <circle cx="20" cy="22" r="6" />
        <circle cx="86" cy="27" r="7" />
        <circle cx="80" cy="22" r="6" />
        <circle cx="14" cy="73" r="7" />
        <circle cx="20" cy="78" r="6" />
        <circle cx="86" cy="73" r="7" />
        <circle cx="80" cy="78" r="6" />
        <path d="M50 18 C30 18 24 34 26 46 C27 54 33 58 35 62 L35 70 L65 70 L65 62 C67 58 73 54 74 46 C76 34 70 18 50 18 Z" />
      </g>
      <g fill="#141414">
        <ellipse cx="40" cy="45" rx="7" ry="8" />
        <ellipse cx="60" cy="45" rx="7" ry="8" />
        <path d="M50 52 L46 60 L54 60 Z" />
        <path
          d="M42 64 L42 70 M48 64 L48 70 M54 64 L54 70 M60 64 L60 70"
          stroke="#141414"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}

function FlagFace({ kind, title }: { kind: FlagKind; title: string }) {
  if (kind === "pirates") return <JollyRoger />;
  if (kind === "government") {
    return (
      <span
        className="font-kana leading-none tracking-[0.1em] text-[#1d3a6e] text-[clamp(1.6rem,15cqw,2.6rem)]"
        lang="ja"
      >
        正義
      </span>
    );
  }
  if (kind === "revolution") {
    return (
      <span
        className="font-kana leading-none tracking-[0.1em] text-[#f6e9d8] text-[clamp(1.6rem,15cqw,2.6rem)]"
        lang="ja"
      >
        革命
      </span>
    );
  }
  return (
    <span className="font-wanted flex size-[clamp(2.6rem,22cqw,3.6rem)] items-center justify-center rounded-full border-2 border-[#fff4dc]/80 text-[#fff4dc] text-[clamp(1.3rem,12cqw,2rem)]">
      {title
        .replace(/^(the|team)\s+/i, "")
        .charAt(0)
        .toUpperCase()}
    </span>
  );
}

const CLOTH: Record<Exclude<FlagKind, "banner">, string> = {
  pirates: "linear-gradient(180deg, #1c1c1c, #0e0e0e)",
  government:
    "linear-gradient(180deg, #2f5aa6 0 9%, #f4f1ea 9% 91%, #2f5aa6 91% 100%)",
  revolution: "linear-gradient(180deg, #a3231d, #7a1914)",
};

/** A faction as its flag on a pole, with a parchment tag below. */
export function AffiliationCard({
  affiliation,
  index = 0,
  className,
}: {
  affiliation: ApiAffiliationRow;
  index?: number;
  className?: string;
}) {
  const title = displayCharacterName(affiliation.name);
  const nameSubtitle = subtitleCharacterName(affiliation.name, title);
  const kind = flagKind(title);
  const cloth =
    kind === "banner"
      ? `linear-gradient(180deg, oklch(0.5 0.13 ${hue(title)}), oklch(0.38 0.11 ${hue(title)}))`
      : CLOTH[kind];

  return (
    <Link
      aria-label={`${title} — open details`}
      className="block h-full outline-offset-4"
      href={`/affiliations/${affiliation.id}`}
    >
      <Pinned index={index} tilt={5}>
        <article
          className={cn(
            "relative flex h-full flex-col gap-4 [container-type:inline-size]",
            className,
          )}
        >
          <div className="relative pt-3 pl-3">
            <span
              aria-hidden
              className="flag-finial absolute top-0 left-0.5 size-3.5 rounded-full"
            />
            <span
              aria-hidden
              className="flag-pole absolute top-2.5 bottom-[-0.5rem] left-[0.6rem] w-1.5 rounded-full"
            />
            <div
              className="flag-cloth relative ml-2 flex aspect-[3/2] w-[90%] items-center justify-center overflow-hidden"
              style={{ background: cloth } as CSSProperties}
            >
              <div aria-hidden className="flag-folds absolute inset-0" />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 grain-overlay opacity-40 mix-blend-overlay"
              />
              <div className="relative flex items-center justify-center">
                <FlagFace kind={kind} title={title} />
              </div>
            </div>
          </div>

          <div className="sea-chart relative mt-auto flex flex-col gap-1 px-4 py-3">
            <h2 className="font-wanted leading-tight tracking-[0.03em] text-balance uppercase text-[clamp(0.95rem,8cqw,1.25rem)]">
              {title}
            </h2>
            {nameSubtitle ? (
              <p className="font-kana truncate text-[0.7rem] text-[#2a1a0e]/65">
                {nameSubtitle}
              </p>
            ) : null}
            <p className="mt-1 flex items-center justify-between font-mono text-[0.6rem] tracking-[0.18em] text-[#2a1a0e]/70 uppercase">
              <span>
                {affiliation.memberCount}{" "}
                {affiliation.memberCount === 1 ? "member" : "members"}
              </span>
              <span className="text-[#8e231b]">
                {kind === "pirates"
                  ? "Pirate crew"
                  : kind === "government"
                    ? "World Government"
                    : kind === "revolution"
                      ? "Revolutionaries"
                      : "Faction"}
              </span>
            </p>
            <Glare />
          </div>
        </article>
      </Pinned>
    </Link>
  );
}
