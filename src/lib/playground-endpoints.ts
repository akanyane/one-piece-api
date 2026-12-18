import {
  AFFILIATION_DETAIL_FIELDS,
  AFFILIATION_FIELDS,
  type ApiFieldRow,
  ARC_FIELDS,
  ARC_RELATION_FIELDS,
  BOUNTY_FIELDS,
  CHAPTER_FIELDS,
  CHARACTER_FIELDS,
  CHARACTER_RELATION_FIELDS,
  DEVIL_FRUIT_FIELDS,
  DEVIL_FRUIT_RELATION_FIELDS,
  EPISODE_FIELDS,
  HAKI_FIELDS,
  ISLAND_FIELDS,
  MOVIE_FIELDS,
  RACE_FIELDS,
  SHIP_FIELDS,
  VOLUME_FIELDS,
  WEAPON_FIELDS,
} from "@/lib/api-fields";

export type PlaygroundParam = {
  name: string;
  placeholder: string;
  hint: string;
};

export type PlaygroundEndpoint = {
  id: string;
  label: string;
  path: string;
  title: string;
  figure: string;
  description: string;
  params: PlaygroundParam[];
  fields: ApiFieldRow[];
};

const INDEX_FIELDS: ApiFieldRow[] = [
  {
    field: "characters",
    type: "string",
    notes: "URL of the characters collection",
  },
  {
    field: "devilFruits",
    type: "string",
    notes: "URL of the devil fruits collection",
  },
  {
    field: "bounties",
    type: "string",
    notes: "URL of the bounties collection",
  },
  { field: "ships", type: "string", notes: "URL of the ships collection" },
  { field: "islands", type: "string", notes: "URL of the islands collection" },
  {
    field: "affiliations",
    type: "string",
    notes: "URL of the affiliations collection",
  },
  {
    field: "chapters",
    type: "string",
    notes: "URL of the chapters collection",
  },
  { field: "volumes", type: "string", notes: "URL of the volumes collection" },
  {
    field: "episodes",
    type: "string",
    notes: "URL of the episodes collection",
  },
  { field: "movies", type: "string", notes: "URL of the movies collection" },
  { field: "arcs", type: "string", notes: "URL of the arcs collection" },
  {
    field: "weapons",
    type: "string",
    notes: "URL of the weapons collection",
  },
  { field: "haki", type: "string", notes: "URL of the haki collection" },
  { field: "races", type: "string", notes: "URL of the races collection" },
];

const PAGINATION_PARAMS: PlaygroundParam[] = [
  { name: "page", placeholder: "1", hint: "1-based" },
  { name: "limit", placeholder: "20", hint: "max 100" },
  { name: "offset", placeholder: "0", hint: "rows to skip, instead of page" },
];

export const PLAYGROUND_ENDPOINTS: PlaygroundEndpoint[] = [
  {
    id: "index",
    label: "/api",
    path: "/api",
    title: "API index",
    figure: "00",
    description:
      "A map of every available endpoint URL. Useful as a discovery call.",
    params: [],
    fields: INDEX_FIELDS,
  },
  {
    id: "characters",
    label: "/api/characters",
    path: "/api/characters",
    title: "Characters",
    figure: "01",
    description:
      "Paginated list of characters with localized names, images, canonical stats, bounties, devil fruits and affiliations. Filter by name, age, status, affiliation or devil fruit.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "luffy", hint: "name search" },
      {
        name: "ageBand",
        placeholder: "18-29",
        hint: "0-12, 13-17, 18-29, 30-59, 60+",
      },
      {
        name: "status",
        placeholder: "alive",
        hint: "alive, deceased, unknown",
      },
      {
        name: "affiliation",
        placeholder: "uuid, from /api/affiliations",
        hint: "current members",
      },
      {
        name: "devilFruit",
        placeholder: "uuid, from /api/devil-fruits",
        hint: "current user",
      },
      { name: "hasDevilFruit", placeholder: "true", hint: "true or false" },
      {
        name: "haki",
        placeholder: "conquerors",
        hint: "observation, armament, conquerors",
      },
      { name: "debutArc", placeholder: "31", hint: "arc number or uuid" },
      { name: "race", placeholder: "fish-men", hint: "race slug" },
      { name: "canon", placeholder: "all", hint: "true, false or all" },
      { name: "source", placeholder: "movie", hint: "non-canon source" },
    ],
    fields: [...CHARACTER_FIELDS, ...CHARACTER_RELATION_FIELDS],
  },
  {
    id: "character",
    label: "/api/characters/{id}",
    path: "/api/characters/{id}",
    title: "Character detail",
    figure: "02",
    description:
      "A single character by id, with bounties, devil fruits and affiliations.",
    params: [
      {
        name: "id",
        placeholder: "uuid, from /api/characters",
        hint: "path param",
      },
    ],
    fields: [...CHARACTER_FIELDS, ...CHARACTER_RELATION_FIELDS],
  },
  {
    id: "devil-fruits",
    label: "/api/devil-fruits",
    path: "/api/devil-fruits",
    title: "Devil fruits",
    figure: "03",
    description:
      "Paginated list of devil fruits by class and model, with who ate each one.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "nika", hint: "name search" },
      { name: "canon", placeholder: "all", hint: "true, false or all" },
    ],
    fields: [...DEVIL_FRUIT_FIELDS, ...DEVIL_FRUIT_RELATION_FIELDS],
  },
  {
    id: "bounties",
    label: "/api/bounties",
    path: "/api/bounties",
    title: "Bounties",
    figure: "04",
    description:
      "Paginated bounty records, with optional status filter and sort order.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "luffy", hint: "holder's name" },
      { name: "isActive", placeholder: "true", hint: "true or false" },
      { name: "sort", placeholder: "high", hint: "high, low or newest" },
      { name: "canon", placeholder: "all", hint: "true, false or all" },
    ],
    fields: BOUNTY_FIELDS,
  },
  {
    id: "ships",
    label: "/api/ships",
    path: "/api/ships",
    title: "Ships",
    figure: "05",
    description: "Paginated list of ships and their fate in the series.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "sunny", hint: "name search" },
    ],
    fields: SHIP_FIELDS,
  },
  {
    id: "islands",
    label: "/api/islands",
    path: "/api/islands",
    title: "Islands",
    figure: "06",
    description: "Paginated list of islands grouped by sea.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "wano", hint: "name search" },
    ],
    fields: ISLAND_FIELDS,
  },
  {
    id: "affiliations",
    label: "/api/affiliations",
    path: "/api/affiliations",
    title: "Affiliations",
    figure: "07",
    description:
      "Paginated list of factions, biggest first, with the number of linked characters.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "straw hat", hint: "name search" },
    ],
    fields: [...AFFILIATION_FIELDS, ...AFFILIATION_DETAIL_FIELDS],
  },
  {
    id: "chapters",
    label: "/api/chapters",
    path: "/api/chapters",
    title: "Chapters",
    figure: "08",
    description:
      "Every released manga chapter in order, with its title and Jump release date.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "romance dawn", hint: "title search" },
      { name: "arc", placeholder: "31, or an arc uuid", hint: "arc filter" },
    ],
    fields: [...CHAPTER_FIELDS, ...ARC_RELATION_FIELDS],
  },
  {
    id: "chapter",
    label: "/api/chapters/{id}",
    path: "/api/chapters/{id}",
    title: "Chapter detail",
    figure: "09",
    description: "A single chapter by its number or UUID.",
    params: [
      { name: "id", placeholder: "1000, or a uuid", hint: "path param" },
    ],
    fields: [...CHAPTER_FIELDS, ...ARC_RELATION_FIELDS],
  },
  {
    id: "volumes",
    label: "/api/volumes",
    path: "/api/volumes",
    title: "Volumes",
    figure: "10",
    description:
      "Manga volumes in order, with the range of chapters each one collects.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "romance dawn", hint: "title search" },
    ],
    fields: VOLUME_FIELDS,
  },
  {
    id: "episodes",
    label: "/api/episodes",
    path: "/api/episodes",
    title: "Episodes",
    figure: "11",
    description:
      "Every aired anime episode in order, with its title and original air date.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "luffy", hint: "title search" },
      { name: "arc", placeholder: "31, or an arc uuid", hint: "arc filter" },
    ],
    fields: [...EPISODE_FIELDS, ...ARC_RELATION_FIELDS],
  },
  {
    id: "movies",
    label: "/api/movies",
    path: "/api/movies",
    title: "Movies",
    figure: "12",
    description: "The theatrical films, numbered by release date.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "film", hint: "title search" },
    ],
    fields: MOVIE_FIELDS,
  },
  {
    id: "arcs",
    label: "/api/arcs",
    path: "/api/arcs",
    title: "Arcs",
    figure: "13",
    description:
      "Story arcs in anime order: canon arcs numbered in story order, with filler arcs between them.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "wano", hint: "name search" },
      { name: "type", placeholder: "canon", hint: "canon or filler" },
    ],
    fields: ARC_FIELDS,
  },
  {
    id: "weapons",
    label: "/api/weapons",
    path: "/api/weapons",
    title: "Weapons",
    figure: "14",
    description:
      "Swords, polearms and guns, best sword grades first, with who wields each one.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "enma", hint: "name search" },
      {
        name: "category",
        placeholder: "blade",
        hint: "blade, polearm, projectile, other",
      },
      {
        name: "grade",
        placeholder: "supreme",
        hint: "supreme, great, skillful, grade",
      },
    ],
    fields: WEAPON_FIELDS,
  },
  {
    id: "haki",
    label: "/api/haki",
    path: "/api/haki",
    title: "Haki",
    figure: "15",
    description:
      "The three kinds of haki and how many characters can use each. Filter characters with ?haki=.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "armament", hint: "name search" },
    ],
    fields: HAKI_FIELDS,
  },
  {
    id: "races",
    label: "/api/races",
    path: "/api/races",
    title: "Races",
    figure: "16",
    description:
      "Races and tribes, most populous first. Filter characters with ?race=.",
    params: [
      ...PAGINATION_PARAMS,
      { name: "q", placeholder: "mink", hint: "name search" },
      { name: "kind", placeholder: "natural", hint: "natural or artificial" },
    ],
    fields: RACE_FIELDS,
  },
];

export const PLAYGROUND_DEFAULT_VALUES: Record<
  string,
  Record<string, string>
> = {
  characters: { limit: "12" },
  chapter: { id: "1000" },
};

export function endpointById(id: string): PlaygroundEndpoint {
  return (
    PLAYGROUND_ENDPOINTS.find((endpoint) => endpoint.id === id) ??
    PLAYGROUND_ENDPOINTS[0]
  );
}

/** Composes the request URL: substitutes `{id}` in the path, appends non-empty query params. */
export function buildRequestUrl(
  base: string,
  endpoint: PlaygroundEndpoint,
  values: Record<string, string>,
): string {
  let path = endpoint.path;
  if (path.includes("{id}")) {
    path = path.replace("{id}", encodeURIComponent((values.id ?? "").trim()));
  }
  const query = endpoint.params
    .filter((p) => p.name !== "id" && (values[p.name] ?? "").trim() !== "")
    .map(
      (p) =>
        `${encodeURIComponent(p.name)}=${encodeURIComponent(values[p.name].trim())}`,
    )
    .join("&");
  return `${base}${path}${query ? `?${query}` : ""}`;
}
