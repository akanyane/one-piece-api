import {
  BookOpen,
  BookText,
  Cherry,
  Clapperboard,
  Coins,
  Dna,
  Flag,
  Languages,
  Library,
  type LucideIcon,
  MapPin,
  Route,
  Sailboat,
  Sword,
  Terminal,
  Tv,
  Users,
} from "lucide-react";

export const REPO_URL = "https://github.com/akanyane/one-piece-api";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** One-liner used by the homepage's section grid. */
  blurb: string;
};

/** People, powers and places of the series. */
export const WORLD_NAV: NavItem[] = [
  {
    href: "/characters",
    label: "Characters",
    icon: Users,
    blurb: "Pirates, marines and everyone in between, with portraits.",
  },
  {
    href: "/devil-fruits",
    label: "Devil fruits",
    icon: Cherry,
    blurb: "Paramecia, Zoan and Logia — names, models and art.",
  },
  {
    href: "/bounties",
    label: "Bounties",
    icon: Coins,
    blurb: "Every price on every head, sortable by Berries.",
  },
  {
    href: "/ships",
    label: "Ships",
    icon: Sailboat,
    blurb: "From the Going Merry to the Moby Dick.",
  },
  {
    href: "/islands",
    label: "Islands",
    icon: MapPin,
    blurb: "Ports of call across the four Blues and the Grand Line.",
  },
  {
    href: "/affiliations",
    label: "Affiliations",
    icon: Flag,
    blurb: "Crews, fleets and factions, ranked by member count.",
  },
  {
    href: "/races",
    label: "Races",
    icon: Dna,
    blurb: "Fish-Men, Minks, Giants and every other race, field-guide style.",
  },
  {
    href: "/weapons",
    label: "Weapons",
    icon: Sword,
    blurb: "Famous blades by grade, and who wields every weapon.",
  },
];

/** The release catalog: manga and anime, in order. */
export const STORY_NAV: NavItem[] = [
  {
    href: "/chapters",
    label: "Chapters",
    icon: BookText,
    blurb: "Every manga chapter since Romance Dawn, with Jump dates.",
  },
  {
    href: "/volumes",
    label: "Volumes",
    icon: Library,
    blurb: "The collected volumes and the chapters inside each one.",
  },
  {
    href: "/episodes",
    label: "Episodes",
    icon: Tv,
    blurb: "Every anime episode with its original air date.",
  },
  {
    href: "/movies",
    label: "Movies",
    icon: Clapperboard,
    blurb: "The theatrical films, from 2000 to Film: Red.",
  },
  {
    href: "/arcs",
    label: "Arcs",
    icon: Route,
    blurb: "Every story arc by saga, plus the anime-only fillers.",
  },
];

/** Site-only extras: no API resource behind them, so no count on the homepage. */
export const EXTRA_NAV: NavItem[] = [
  {
    href: "/japanese",
    label: "Japanese",
    icon: Languages,
    blurb: "Learn the series' vocabulary, carved in Poneglyph stone.",
  },
];

/** Catalog sections — one per API resource with a browsable page. */
export const CATALOG_NAV: NavItem[] = [...WORLD_NAV, ...STORY_NAV];

/** Developer-facing pages. */
export const DEV_NAV: NavItem[] = [
  {
    href: "/documentation",
    label: "Docs",
    icon: BookOpen,
    blurb: "Routes, parameters and response shapes.",
  },
  {
    href: "/playground",
    label: "Playground",
    icon: Terminal,
    blurb: "Fire live requests from the browser.",
  },
];

/** Header dropdowns, mobile sheet and footer columns, in order. */
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "World", items: WORLD_NAV },
  { title: "Story", items: [...STORY_NAV, ...EXTRA_NAV] },
  { title: "Developers", items: DEV_NAV },
];
