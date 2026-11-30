import Image from "next/image";
import Link from "next/link";

import { Glare, Pinned } from "@/components/releases/release-cards";
import {
  displayCharacterName,
  displayFruitName,
  isGenericFruitArt,
  subtitleFruitName,
} from "@/lib/character-name";
import { cn } from "@/lib/utils";
import type { Tables } from "@/supabase/database.types";

/** As the API returns it: no `art_rank` (a site sort key), plus `users`. */
export type ApiDevilFruitRow = Omit<Tables<"devil_fruits">, "art_rank"> & {
  users?: { id: string; name: unknown; is_active: boolean }[];
};

/** Each class in the ink the encyclopedia would print it in, with its Japanese name. */
const CLASS: Record<string, { kanji: string; ink: string }> = {
  Paramecia: { kanji: "超人系", ink: "#6a3a9a" },
  Zoan: { kanji: "動物系", ink: "#2f6a35" },
  Logia: { kanji: "自然系", ink: "#1f5c96" },
};
const UNKNOWN_CLASS = { kanji: "不明", ink: "#5a4a3a" };

/** Zoan sub-classes, as printed under the class stamp. */
function subClassKanji(subType: string | null): string | null {
  if (!subType) return null;
  if (/artificial/i.test(subType)) return "人造幻獣種";
  if (/mythical/i.test(subType)) return "幻獣種";
  if (/ancient/i.test(subType)) return "古代種";
  return null;
}

/** The spiral every devil fruit is covered in, as a faint watermark. */
function Swirl({ className, color }: { className?: string; color: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 100 100"
    >
      <path
        d="M50 50 m0 -4 a4 4 0 1 1 -4 4 a8 8 0 0 1 8 -8 a12 12 0 0 1 12 12 a16 16 0 0 1 -16 16 a20 20 0 0 1 -20 -20 a24 24 0 0 1 24 -24 a28 28 0 0 1 28 28 a32 32 0 0 1 -32 32 a36 36 0 0 1 -36 -36"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="2.4"
      />
    </svg>
  );
}

/** Small ink flourish in each corner of the plate. */
function Corner({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("absolute size-4 text-[#2b1d12]/70", className)}
      fill="none"
      viewBox="0 0 16 16"
    >
      <path d="M1 15 V5 Q1 1 5 1 H15" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="5" cy="5" fill="currentColor" r="1.3" />
    </svg>
  );
}

/** A devil fruit as its entry in the Devil Fruit Encyclopedia. */
export function DevilFruitCard({
  fruit,
  index = 0,
  entry,
  className,
}: {
  fruit: ApiDevilFruitRow;
  index?: number;
  /** Entry number printed on the page ("No. 042"). */
  entry?: number;
  className?: string;
}) {
  const title = displayFruitName(fruit.name);
  const nameJp = subtitleFruitName(fruit.name, title);
  const model = fruit.model ? displayCharacterName(fruit.model) : null;
  const cls = (fruit.type && CLASS[fruit.type]) || UNKNOWN_CLASS;
  const sub = subClassKanji(fruit.sub_type);
  const generic = isGenericFruitArt(fruit.image_url);
  const users = fruit.users ?? [];
  const current = users.filter((u) => u.is_active);
  const former = users.filter((u) => !u.is_active);

  return (
    <Link
      aria-label={`${title} — open details`}
      className="block h-full outline-offset-4"
      href={`/devil-fruits/${fruit.id}`}
    >
      <Pinned index={index} tilt={6}>
        <article
          className={cn(
            "encyclopedia-page relative flex h-full flex-col gap-3 py-4 pr-4 pl-6 [container-type:inline-size]",
            className,
          )}
        >
          <header className="flex items-center justify-between gap-2 border-b border-[#2b1d12]/25 pb-1.5 font-mono text-[0.52rem] tracking-[0.22em] text-[#2b1d12]/60 uppercase">
            <span>
              <span className="font-kana tracking-[0.12em]" lang="ja">
                悪魔の実図鑑
              </span>{" "}
              · Devil Fruit Encyclopedia
            </span>
            {entry ? (
              <span className="tabular-nums">
                No. {String(entry).padStart(3, "0")}
              </span>
            ) : null}
          </header>

          <div className="fruit-plate relative aspect-square w-full overflow-hidden bg-[#f3e6c8] p-[5%]">
            {/* Real art has its own spirals; the watermark dresses the stand-ins. */}
            {generic || !fruit.image_url ? (
              <Swirl
                className="absolute inset-[8%] opacity-[0.12]"
                color={cls.ink}
              />
            ) : null}
            <Corner className="top-2 left-2" />
            <Corner className="top-2 right-2 rotate-90" />
            <Corner className="right-2 bottom-2 rotate-180" />
            <Corner className="bottom-2 left-2 -rotate-90" />
            {fruit.image_url ? (
              <div className="relative size-full">
                <Image
                  alt={generic ? `${title} (appearance unknown)` : title}
                  className={cn(
                    "fruit-print object-contain transition-transform duration-700 ease-out group-hover:scale-[1.06]",
                    generic && "opacity-80",
                  )}
                  fill
                  sizes="(min-width: 1280px) 320px, (min-width: 640px) 45vw, 90vw"
                  src={fruit.image_url}
                />
              </div>
            ) : null}
            {generic ? (
              <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 font-mono text-[0.5rem] tracking-[0.24em] whitespace-nowrap text-[#2b1d12]/60 uppercase">
                Appearance unknown
              </span>
            ) : null}

            {/* The class stamp, inked over the corner of the plate. */}
            <span
              className="ink-stamp-round font-kana absolute top-3 right-3 flex size-[clamp(3rem,22cqw,3.8rem)] -rotate-[12deg] flex-col items-center justify-center rounded-full bg-[#f3e6c8]/40 leading-none"
              style={{ color: cls.ink }}
            >
              <span className="text-[clamp(0.62rem,4.6cqw,0.8rem)]" lang="ja">
                {cls.kanji}
              </span>
              {sub ? (
                <span className="mt-0.5 text-[0.45rem]" lang="ja">
                  {sub}
                </span>
              ) : null}
            </span>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p
              className="font-mono text-[0.55rem] tracking-[0.24em] uppercase"
              style={{ color: cls.ink }}
            >
              {fruit.type ?? "Unknown class"}
              {fruit.sub_type ? ` · ${fruit.sub_type}` : ""}
            </p>
            <h2 className="font-wanted leading-[1.05] tracking-[0.02em] text-balance uppercase text-[clamp(1rem,8.5cqw,1.4rem)]">
              {title}
            </h2>
            {nameJp ? (
              <p className="font-kana truncate text-xs text-[#2b1d12]/65">
                {nameJp}
              </p>
            ) : null}
            {model ? (
              <p className="text-xs text-[#2b1d12]/80 italic">Model: {model}</p>
            ) : null}

            <div className="mt-auto space-y-0.5 border-t border-dashed border-[#2b1d12]/25 pt-2 text-[0.72rem]">
              <p>
                <span className="font-mono text-[0.55rem] tracking-[0.2em] text-[#2b1d12]/55 uppercase">
                  {current.length > 0 ? "Eaten by " : "Current user unknown"}
                </span>
                <span className="font-medium">
                  {current.map((u) => displayCharacterName(u.name)).join(", ")}
                </span>
              </p>
              {former.length > 0 ? (
                <p className="truncate text-[#2b1d12]/65">
                  <span className="font-mono text-[0.55rem] tracking-[0.2em] uppercase">
                    Formerly{" "}
                  </span>
                  {former.map((u) => displayCharacterName(u.name)).join(", ")}
                </p>
              ) : null}
            </div>
          </div>
          <Glare />
        </article>
      </Pinned>
    </Link>
  );
}
