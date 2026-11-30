import Image from "next/image";

import { Glare, Pinned } from "@/components/releases/release-cards";
import {
  displayCharacterName,
  subtitleCharacterName,
} from "@/lib/character-name";
import { cn } from "@/lib/utils";
import type { Tables } from "@/supabase/database.types";

export type ApiIslandRow = Tables<"islands">;

function extraDataField(extraData: unknown, key: string): string | null {
  if (!extraData || typeof extraData !== "object") return null;
  const v = (extraData as Record<string, unknown>)[key];
  return typeof v === "string" && v.trim() ? v : null;
}

/** A colour per sea, so neighbouring islands read as one region. */
const SEA_COLOR: Record<string, string> = {
  "East Blue": "oklch(0.72 0.12 230)",
  "West Blue": "oklch(0.66 0.1 260)",
  "North Blue": "oklch(0.78 0.08 205)",
  "South Blue": "oklch(0.7 0.11 185)",
  Paradise: "oklch(0.76 0.13 160)",
  "New World": "oklch(0.68 0.16 25)",
  "Grand Line": "oklch(0.8 0.13 85)",
  "Calm Belt": "oklch(0.75 0.03 240)",
  "Red Line": "oklch(0.62 0.18 25)",
  Sky: "oklch(0.92 0.04 220)",
};

/** A small island on the horizon, for islands without art. */
function IslandSilhouette() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 100 100"
    >
      <defs>
        <linearGradient id="pose-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3f7fa6" />
          <stop offset="0.6" stopColor="#9cc9de" />
          <stop offset="0.6" stopColor="#2b6c8f" />
          <stop offset="1" stopColor="#123a52" />
        </linearGradient>
      </defs>
      <rect fill="url(#pose-sky)" height="100" width="100" />
      <path d="M22 61 Q38 38 52 46 Q62 34 78 61 Z" fill="#2f5a3a" />
      <path d="M44 61 Q52 50 60 61 Z" fill="#3f7348" />
      <path
        d="M58 44 Q60 36 64 34 M58 44 Q55 37 51 36 M58 44 Q62 40 67 41"
        fill="none"
        stroke="#2f5a3a"
        strokeWidth="1.4"
      />
      <path d="M58 44 L57 54" stroke="#4b3a24" strokeWidth="1.2" />
    </svg>
  );
}

/** An island as an Eternal Pose: a glass orb whose needle points to it. */
export function IslandCard({
  island,
  index = 0,
  className,
}: {
  island: ApiIslandRow;
  index?: number;
  className?: string;
}) {
  const title = displayCharacterName(island.name);
  const nameSubtitle = subtitleCharacterName(island.name, title);
  const affiliation = extraDataField(island.extra_data, "affiliation");
  const kind = extraDataField(island.extra_data, "type");
  const population = extraDataField(island.extra_data, "population");
  const sea = island.sea;

  return (
    <Pinned index={index} tilt={6}>
      <article
        className={cn(
          "pose-velvet relative flex h-full flex-col items-center gap-0 px-5 pt-5 pb-5 [container-type:inline-size]",
          className,
        )}
      >
        {sea ? (
          <span
            className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-black/35 px-2 py-0.5 text-[0.6rem] font-medium tracking-[0.12em] uppercase backdrop-blur-sm"
            style={{ color: SEA_COLOR[sea] ?? "#f2ead8" }}
          >
            <span
              className="size-1.5 rounded-full"
              style={{ background: SEA_COLOR[sea] ?? "#f2ead8" }}
            />
            {sea}
          </span>
        ) : null}

        {/* The pose: glass orb on a little wooden stand. */}
        <div className="glass-orb relative mt-3 aspect-square w-[68%] overflow-hidden rounded-full bg-[#123a52]">
          {island.image_url ? (
            <Image
              alt={title}
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.08]"
              fill
              sizes="(min-width: 1280px) 240px, (min-width: 640px) 34vw, 66vw"
              src={island.image_url}
            />
          ) : (
            <IslandSilhouette />
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_45%,rgba(0,20,40,0.55))]"
          />
          <svg
            aria-hidden="true"
            className="pose-needle absolute top-1/2 left-1/2 h-[62%] w-[12%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]"
            viewBox="0 0 10 60"
          >
            <path d="M5 0 L8.5 30 L5 27 L1.5 30 Z" fill="#d6372b" />
            <path d="M5 60 L1.5 30 L5 33 L8.5 30 Z" fill="#f2ead8" />
            <circle
              cx="5"
              cy="30"
              fill="#c8952f"
              r="2.2"
              stroke="#6d4a14"
              strokeWidth="0.6"
            />
          </svg>
          <div aria-hidden className="glass-shine absolute inset-0" />
        </div>
        <div
          aria-hidden
          className="pose-stand -mt-1 h-3 w-[34%] rounded-b-md"
        />
        <div
          aria-hidden
          className="pose-stand h-2 w-[48%] rounded-b-lg opacity-90"
        />

        <div className="brass-plate mt-4 w-full rounded-md px-3 py-2 text-center">
          <h2 className="font-wanted leading-tight tracking-[0.04em] text-balance uppercase text-[clamp(0.95rem,8cqw,1.3rem)]">
            {title}
          </h2>
          {nameSubtitle ? (
            <p className="font-kana mt-0.5 truncate text-[0.7rem] text-[#3a2508]/75">
              {nameSubtitle}
            </p>
          ) : null}
        </div>

        <dl className="mt-3 grid w-full grid-cols-2 gap-x-3 gap-y-1.5 text-[0.72rem]">
          {(
            [
              ["Kind", kind],
              ["Population", population],
              ["Ruled by", affiliation],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div
                className={cn("min-w-0", label === "Ruled by" && "col-span-2")}
                key={label}
              >
                <dt className="font-mono text-[0.55rem] tracking-[0.22em] text-[#f2ead8]/50 uppercase">
                  {label}
                </dt>
                <dd className="truncate font-medium text-[#f2ead8]">{value}</dd>
              </div>
            ))}
        </dl>
        <Glare className="rounded-[inherit]" />
      </article>
    </Pinned>
  );
}
