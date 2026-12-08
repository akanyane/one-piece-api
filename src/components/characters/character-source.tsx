import {
  BookOpen,
  Clapperboard,
  Drama,
  Gamepad2,
  type LucideIcon,
  Shapes,
  Sparkles,
  Tv,
  Video,
} from "lucide-react";

import {
  CHARACTER_SOURCES,
  type CharacterSource,
} from "@/lib/characters-catalog-url";

/**
 * How each non-canon source reads on the site. `stamp` is the word inked on
 * the wanted poster; the ink colour lives in globals.css under
 * `[data-nc-source]`, so posters, chips and badges share it.
 */
export const SOURCE_META: Record<
  CharacterSource,
  { label: string; stamp: string; icon: LucideIcon; hint: string }
> = {
  anime: {
    label: "Anime filler",
    stamp: "FILLER",
    icon: Tv,
    hint: "Anime-only episodes",
  },
  movie: {
    label: "Movies",
    stamp: "MOVIE",
    icon: Clapperboard,
    hint: "The films, from 2000 to Film: Red",
  },
  special: {
    label: "TV specials",
    stamp: "SPECIAL",
    icon: Sparkles,
    hint: "TV specials, Episode of… and OVAs",
  },
  game: {
    label: "Games",
    stamp: "GAME",
    icon: Gamepad2,
    hint: "Video games, from WonderSwan to Odyssey",
  },
  novel: {
    label: "Novels",
    stamp: "NOVEL",
    icon: BookOpen,
    hint: "Light novels: HEROINES, ZORO, Law, A…",
  },
  stage: {
    label: "Stage & events",
    stamp: "STAGE",
    icon: Drama,
    hint: "Premier Shows, Super Kabuki, attractions",
  },
  "live-action": {
    label: "Live-action",
    stamp: "LIVE-ACTION",
    icon: Video,
    hint: "The live-action series",
  },
  other: {
    label: "Other",
    stamp: "EXTRA",
    icon: Shapes,
    hint: "Art books, magazine extras and sketches",
  },
};

/** A stored `source` value, if it is one the site knows. */
export function knownSource(v: unknown): CharacterSource | undefined {
  return CHARACTER_SOURCES.find((s) => s === v);
}
