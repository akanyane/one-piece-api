import Image from "next/image";
import Link from "next/link";

import { Glare, Pinned } from "@/components/releases/release-cards";
import { displayCharacterName } from "@/lib/character-name";
import { cn } from "@/lib/utils";

export type WeaponOwner = {
  id: string;
  name: unknown;
  status: string;
  is_active: boolean;
};

export type WeaponRow = {
  id: string;
  name: { en?: string | null; jp?: string | null; romaji?: string | null };
  category: "blade" | "polearm" | "projectile" | "other";
  type: string | null;
  grade: string | null;
  meaning: string | null;
  first_chapter: number | null;
  first_episode: number | null;
  image_url: string | null;
  owners: WeaponOwner[];
};

/** The grade as it would be brushed on a sword's seal: 最上大業物 … 業物. */
export const GRADE_SEAL: Record<string, string> = {
  "Supreme Grade": "最上大業物",
  "Great Grade": "大業物",
  "Skillful Grade": "良業物",
  Grade: "業物",
};

/** Ungraded weapons get a one-character seal for their kind. */
export const CATEGORY_SEAL: Record<WeaponRow["category"], string> = {
  blade: "刀",
  polearm: "槍",
  projectile: "銃",
  other: "武",
};

export const CATEGORY_LABEL: Record<WeaponRow["category"], string> = {
  blade: "Blade",
  polearm: "Polearm",
  projectile: "Projectile",
  other: "Other",
};

/** A hanko: red square stamp, the kanji brushed top to bottom. */
export function Hanko({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  // Up to two kanji fit a square seal; longer grades get a tall one.
  const long = text.length > 2;
  return (
    <span
      aria-hidden
      className={cn(
        "hanko font-kana inline-flex shrink-0 -rotate-[4deg] items-center justify-center leading-none [writing-mode:vertical-rl]",
        long
          ? "h-[4.6rem] w-8 py-1.5 text-[0.82rem] tracking-[0.04em]"
          : "size-10 text-xl",
        className,
      )}
    >
      {text}
    </span>
  );
}

/** Line drawing of the weapon's kind, inked in the paper's colour. */
function Silhouette({ category }: { category: WeaponRow["category"] }) {
  const common = {
    className: "h-6 w-full text-[#1f1a16]/70",
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.6,
    viewBox: "0 0 320 32",
    preserveAspectRatio: "xMidYMid meet",
  };
  if (category === "blade") {
    return (
      <svg aria-hidden="true" {...common}>
        {/* Curved blade, hamon line, tsuba and wrapped hilt. */}
        <path
          d="M8 20 Q120 4 222 12 L222 20 Q120 14 8 20 Z"
          fill="currentColor"
          fillOpacity="0.08"
        />
        <path
          d="M30 17.6 Q120 9 214 14.5"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <ellipse cx="230" cy="16" rx="5" ry="11" />
        <path d="M236 12 L304 12 Q312 16 304 20 L236 20 Z" />
        <path
          d="M244 12 l8 8 M252 12 l8 8 M260 12 l8 8 M268 12 l8 8 M276 12 l8 8 M284 12 l8 8 M252 20 l8 -8 M260 20 l8 -8 M268 20 l8 -8 M276 20 l8 -8 M284 20 l8 -8 M292 20 l8 -8"
          strokeWidth="0.9"
        />
      </svg>
    );
  }
  if (category === "polearm") {
    return (
      <svg aria-hidden="true" {...common}>
        <path d="M8 16 L262 16" strokeWidth="2.2" />
        <path
          d="M262 16 Q286 6 312 16 Q286 26 262 16 Z"
          fill="currentColor"
          fillOpacity="0.12"
        />
        <path d="M254 11 L262 16 L254 21" />
        <path d="M40 13 L40 19 M80 13 L80 19" />
      </svg>
    );
  }
  if (category === "projectile") {
    return (
      <svg aria-hidden="true" {...common}>
        {/* Flintlock: barrel, lock and curved grip. */}
        <path d="M70 12 L250 12 L250 18 L118 18" />
        <path
          d="M118 18 L104 18 Q92 30 70 30 Q64 22 76 16 L70 12"
          fill="currentColor"
          fillOpacity="0.1"
        />
        <path d="M128 18 Q132 26 140 24" />
        <path d="M100 12 L108 5 L114 7" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" {...common}>
      <path d="M8 16 L130 16 M190 16 L312 16" strokeDasharray="2 5" />
      <path
        d="M160 6 L170 16 L160 26 L150 16 Z"
        fill="currentColor"
        fillOpacity="0.12"
      />
    </svg>
  );
}

/**
 * The appraiser's photograph, pasted on the certificate with paper photo
 * corners. Anime stills, so they're cropped to one frame and warmed to sit on
 * the washi; the warmth lifts on hover.
 */
export function AppraisalPhoto({
  src,
  alt,
  sizes,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "appraisal-photo relative shrink-0 bg-[#fdfaf2] p-[5px] pb-[7px]",
        className,
      )}
    >
      <div className="relative size-full overflow-hidden bg-[#1f1a16]/10">
        <Image
          alt={alt}
          className="object-cover sepia-[0.28] saturate-[0.85] transition-[filter,scale] duration-500 ease-out group-hover:scale-[1.04] group-hover:sepia-0 group-hover:saturate-100"
          fill
          sizes={sizes}
          src={src}
        />
      </div>
      {(
        [
          "top-0 left-0",
          "top-0 right-0 rotate-90",
          "bottom-0 right-0 rotate-180",
          "bottom-0 left-0 -rotate-90",
        ] as const
      ).map((pos) => (
        <span
          aria-hidden
          className={cn("photo-corner absolute size-3.5", pos)}
          key={pos}
        />
      ))}
    </div>
  );
}

function OwnerLink({ owner }: { owner: WeaponOwner }) {
  return (
    <Link
      className="relative z-10 underline decoration-[#a3261d]/40 underline-offset-2 hover:text-[#a3261d] hover:decoration-[#a3261d]"
      href={`/characters/${owner.id}`}
    >
      {displayCharacterName(owner.name)}
    </Link>
  );
}

/** A weapon as its origami: appraisal certificate with a grade seal. */
export function WeaponCertificate({
  weapon,
  index,
}: {
  weapon: WeaponRow;
  index: number;
}) {
  const current = weapon.owners.filter((o) => o.is_active);
  const former = weapon.owners.filter((o) => !o.is_active);
  const seal = weapon.grade
    ? GRADE_SEAL[weapon.grade]
    : CATEGORY_SEAL[weapon.category];
  return (
    <Pinned index={index} tilt={6}>
      <article className="origami relative flex h-full flex-col gap-3 p-5 [container-type:inline-size]">
        {weapon.image_url ? (
          <AppraisalPhoto
            alt={weapon.name.en ?? "Weapon"}
            className="aspect-[16/9] w-full -rotate-[0.8deg]"
            sizes="(min-width: 1280px) 340px, (min-width: 640px) 45vw, 90vw"
            src={weapon.image_url}
          />
        ) : null}
        <div className="relative flex min-w-0 flex-1 gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p className="font-mono text-[0.55rem] tracking-[0.26em] text-[#a3261d] uppercase">
              {weapon.grade ?? CATEGORY_LABEL[weapon.category]}
              {weapon.type ? ` · ${weapon.type}` : ""}
            </p>
            <h2 className="font-wanted leading-[1.05] tracking-[0.02em] text-balance uppercase text-[clamp(1.05rem,9cqw,1.45rem)]">
              {weapon.name.en}
            </h2>
            {weapon.name.romaji && weapon.name.romaji !== weapon.name.en ? (
              <p className="text-xs text-[#1f1a16]/60 italic">
                {weapon.name.romaji}
              </p>
            ) : null}
            {weapon.meaning ? (
              <p className="text-xs text-[#1f1a16]/75">“{weapon.meaning}”</p>
            ) : null}
            {weapon.image_url ? null : (
              <div className="mt-auto pt-2">
                <Silhouette category={weapon.category} />
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-center gap-2.5 pt-0.5">
            {weapon.name.jp ? (
              <span
                className="font-kana max-h-36 overflow-hidden leading-none tracking-[0.12em] [text-orientation:upright] [writing-mode:vertical-rl] text-[clamp(1rem,8cqw,1.35rem)]"
                lang="ja"
              >
                {weapon.name.jp}
              </span>
            ) : null}
            <Hanko className="mt-auto" text={seal} />
          </div>
        </div>

        <div className="relative space-y-1 border-t border-dashed border-[#1f1a16]/25 pt-2 text-[0.72rem]">
          <p>
            <span className="font-mono text-[0.55rem] tracking-[0.2em] text-[#1f1a16]/55 uppercase">
              {current.length > 0 ? "Wielded by " : "No current owner"}
            </span>
            {current.map((o, i) => (
              <span key={o.id}>
                {i > 0 ? ", " : ""}
                <OwnerLink owner={o} />
              </span>
            ))}
          </p>
          {former.length > 0 ? (
            <p className="text-[#1f1a16]/65">
              <span className="font-mono text-[0.55rem] tracking-[0.2em] uppercase">
                Formerly{" "}
              </span>
              {former.map((o, i) => (
                <span key={o.id}>
                  {i > 0 ? ", " : ""}
                  <OwnerLink owner={o} />
                </span>
              ))}
            </p>
          ) : null}
          {weapon.first_chapter !== null || weapon.first_episode !== null ? (
            <p className="font-mono text-[0.58rem] tracking-[0.14em] text-[#1f1a16]/55 uppercase">
              First seen{" "}
              {[
                weapon.first_chapter !== null
                  ? `ch. ${weapon.first_chapter}`
                  : null,
                weapon.first_episode !== null
                  ? `ep. ${weapon.first_episode}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>
        <Glare />
      </article>
    </Pinned>
  );
}
