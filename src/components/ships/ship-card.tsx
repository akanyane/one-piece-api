import Image from "next/image";

import { Glare, Pinned } from "@/components/releases/release-cards";
import {
  displayCharacterName,
  subtitleCharacterName,
} from "@/lib/character-name";
import { cn } from "@/lib/utils";
import type { Tables } from "@/supabase/database.types";

export type ApiShipRow = Tables<"ships">;

function extraDataField(extraData: unknown, key: string): string | null {
  if (!extraData || typeof extraData !== "object") return null;
  const v = (extraData as Record<string, unknown>)[key];
  return typeof v === "string" && v.trim() ? v : null;
}

/** Rivets around the porthole ring, as percentages of the ring's box. */
const RIVETS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 + Math.PI / 8;
  return { left: 50 + 46.5 * Math.sin(a), top: 50 - 46.5 * Math.cos(a) };
});

/** A sailing ship on a moonlit sea, for ships without art. */
function ShipSilhouette() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 100 100"
    >
      <defs>
        <linearGradient id="porthole-sea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#1d4a63" />
          <stop offset="0.62" stopColor="#0f2c40" />
          <stop offset="0.62" stopColor="#0a2231" />
          <stop offset="1" stopColor="#06141f" />
        </linearGradient>
      </defs>
      <rect fill="url(#porthole-sea)" height="100" width="100" />
      <circle cx="72" cy="26" fill="#f4e6c4" opacity="0.85" r="7" />
      <g fill="#050d14">
        <path d="M24 64 L76 64 L70 72 L30 72 Z" />
        <path d="M49 30 L49 63 L51 63 L51 30 Z" />
        <path d="M51 32 Q66 44 51 58 Z" />
        <path d="M49 36 Q36 46 49 58 Z" />
        <path d="M51 30 L60 33 L51 36 Z" />
      </g>
      <path
        d="M10 76 Q20 73 30 76 T50 76 T70 76 T90 76"
        fill="none"
        opacity="0.35"
        stroke="#9fd0e8"
        strokeWidth="0.8"
      />
    </svg>
  );
}

const STAMP: Record<string, string | undefined> = {
  Destroyed: "SUNK",
  Unknown: "UNKNOWN",
};

/** A ship as a harbour plaque: planks, a brass porthole and an engraved plate. */
export function ShipCard({
  ship,
  index = 0,
  className,
}: {
  ship: ApiShipRow;
  index?: number;
  className?: string;
}) {
  const title = displayCharacterName(ship.name);
  const nameSubtitle = subtitleCharacterName(ship.name, title);
  const affiliation = extraDataField(ship.extra_data, "affiliation");
  const length = extraDataField(ship.extra_data, "length");
  const stamp = STAMP[ship.status];

  return (
    <Pinned index={index} tilt={6}>
      <article
        className={cn(
          "wood-plaque relative flex h-full flex-col items-center gap-4 px-5 pt-6 pb-5 [container-type:inline-size]",
          className,
        )}
      >
        {[
          "top-2.5 left-2.5",
          "top-2.5 right-2.5",
          "bottom-2.5 left-2.5",
          "bottom-2.5 right-2.5",
        ].map((pos) => (
          <span
            aria-hidden
            className={cn("brass-rivet absolute size-2 rounded-full", pos)}
            key={pos}
          />
        ))}

        <div className="brass-ring relative aspect-square w-[74%] rounded-full p-[7%]">
          {RIVETS.map(({ left, top }) => (
            <span
              aria-hidden
              className="brass-rivet absolute size-[5%] -translate-x-1/2 -translate-y-1/2 rounded-full"
              key={`${left}-${top}`}
              style={{ left: `${left}%`, top: `${top}%` }}
            />
          ))}
          <div className="relative size-full overflow-hidden rounded-full bg-[#0a2231] shadow-[inset_0_0_18px_rgba(0,0,0,0.7)] ring-2 ring-black/50">
            {ship.image_url ? (
              <Image
                alt={title}
                className={cn(
                  "object-cover transition-transform duration-700 ease-out group-hover:scale-[1.08]",
                  ship.status === "Destroyed" && "grayscale-[0.6]",
                )}
                fill
                sizes="(min-width: 1280px) 260px, (min-width: 640px) 36vw, 70vw"
                src={ship.image_url}
              />
            ) : (
              <ShipSilhouette />
            )}
            <div aria-hidden className="glass-shine absolute inset-0" />
            {stamp ? (
              <span
                className={cn(
                  "font-wanted absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[14deg] border-[3px] px-2 py-0.5 tracking-[0.08em] whitespace-nowrap text-[clamp(0.85rem,8cqw,1.3rem)]",
                  ship.status === "Destroyed"
                    ? "border-[#d23a2e] bg-black/30 text-[#ff5a4b]"
                    : "border-[#e8dcc0]/80 bg-black/30 text-[#f1e6c8]",
                )}
              >
                {stamp}
              </span>
            ) : null}
          </div>
        </div>

        <div className="brass-plate w-full rounded-md px-3 py-2 text-center">
          <h2 className="font-wanted leading-tight tracking-[0.04em] text-balance uppercase text-[clamp(0.95rem,8cqw,1.3rem)]">
            {title}
          </h2>
          {nameSubtitle ? (
            <p className="font-kana mt-0.5 truncate text-[0.7rem] text-[#3a2508]/75">
              {nameSubtitle}
            </p>
          ) : null}
        </div>

        <dl className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5 text-[0.72rem]">
          {(
            [
              ["Type", ship.type],
              ["Status", ship.status],
              ["Flag", affiliation],
              ["Length", length],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div
                className={cn("min-w-0", label === "Flag" && "col-span-2")}
                key={label}
              >
                <dt className="font-mono text-[0.55rem] tracking-[0.22em] text-[#e2c88f]/60 uppercase">
                  {label}
                </dt>
                <dd className="truncate font-medium text-[#f4e6c4]">{value}</dd>
              </div>
            ))}
        </dl>
        <Glare className="rounded-[inherit]" />
      </article>
    </Pinned>
  );
}
