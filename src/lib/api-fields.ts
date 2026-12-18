import type { Tables } from "@/supabase/database.types";

export type ApiFieldRow = { field: string; type: string; notes?: string };

type FieldDef<K extends string> = { key: K; type: string; notes?: string };

function toRows<K extends string>(fields: FieldDef<K>[]): ApiFieldRow[] {
  return fields.map(({ key, type, notes }) => ({ field: key, type, notes }));
}

const CHARACTER_FIELD_DEFS: FieldDef<keyof Tables<"characters">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "name",
    type: "object | null",
    notes: "Localized name; see CharacterNameJson when present",
  },
  { key: "age", type: "number | null" },
  {
    key: "birthday",
    type: "object | null",
    notes: "Structured birthday payload when present",
  },
  { key: "blood_type", type: "string" },
  { key: "height", type: "number | null" },
  { key: "status", type: "string" },
  { key: "image_url", type: "string | null" },
  {
    key: "canon",
    type: "boolean",
    notes: "false for movie, anime-only, game, novel and stage-show characters",
  },
  {
    key: "source",
    type: "string | null",
    notes:
      "Non-canon only: anime, movie, special, game, novel, stage, live-action or other",
  },
  {
    key: "extra_data",
    type: "object | null",
    notes:
      "Free-form extra fields, e.g. origin, epithet, occupation, affiliation, first_appearance",
  },
  {
    key: "first_chapter",
    type: "number | null",
    notes:
      "Manga debut, from first_appearance; null for anime/SBS/novel-only and non-canon",
  },
  { key: "first_episode", type: "number | null", notes: "Anime debut" },
];

const BOUNTY_FIELD_DEFS: FieldDef<keyof Tables<"bounties">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  { key: "amount", type: "number | null" },
  { key: "character_id", type: "string | null", notes: "FK → characters.id" },
  { key: "is_active", type: "boolean" },
];

const DEVIL_FRUIT_FIELD_DEFS: FieldDef<keyof Tables<"devil_fruits">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "name",
    type: "object | null",
    notes:
      "Localized fruit name; CharacterNameJson when present (en, jp, romaji)",
  },
  {
    key: "model",
    type: "object | null",
    notes: "Localized model name; same CharacterNameJson shape when present",
  },
  { key: "type", type: "string | null", notes: "e.g. Paramecia, Zoan, Logia" },
  { key: "sub_type", type: "string | null" },
  { key: "image_url", type: "string | null" },
  {
    key: "canon",
    type: "boolean",
    notes: "false for movie and anime-only fruits",
  },
];

const SHIP_FIELD_DEFS: FieldDef<keyof Tables<"ships">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "name",
    type: "object | null",
    notes: "Localized name; CharacterNameJson shape when present",
  },
  { key: "status", type: "string", notes: "e.g. Active, Destroyed, Unknown" },
  { key: "type", type: "string | null", notes: "Ship class, when known" },
  { key: "image_url", type: "string | null" },
  {
    key: "extra_data",
    type: "object | null",
    notes:
      "Free-form extra fields, e.g. affiliation, first_appearance, length, height",
  },
];

const ISLAND_FIELD_DEFS: FieldDef<keyof Tables<"islands">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "name",
    type: "object | null",
    notes: "Localized name; CharacterNameJson shape when present",
  },
  {
    key: "sea",
    type: "string | null",
    notes:
      "East Blue, West Blue, North Blue, South Blue, Paradise, New World, Grand Line, Calm Belt, Red Line or Sky; null if unknown",
  },
  { key: "image_url", type: "string | null" },
  {
    key: "extra_data",
    type: "object | null",
    notes:
      "Free-form extra fields, e.g. affiliation, type, population, first_appearance",
  },
];

const AFFILIATION_FIELD_DEFS: FieldDef<string>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "name",
    type: "object | null",
    notes: "Localized name; CharacterNameJson shape when present",
  },
  {
    key: "memberCount",
    type: "number",
    notes:
      "Number of characters linked to this affiliation; computed per request, not a stored column",
  },
];

const RELEASE_BASE_DEFS = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    key: "number",
    type: "number",
    notes: "Official number; also accepted in place of the id in the path",
  },
  {
    key: "name",
    type: "object",
    notes: "Title; CharacterNameJson shape (en, jp, romaji)",
  },
] as const;

const CHAPTER_FIELD_DEFS: FieldDef<keyof Tables<"chapters">>[] = [
  ...RELEASE_BASE_DEFS,
  { key: "arc_id", type: "string | null", notes: "FK → arcs.id" },
  {
    key: "release_date",
    type: "string | null",
    notes: "YYYY-MM-DD, Weekly Shōnen Jump release in Japan",
  },
];

const VOLUME_FIELD_DEFS: FieldDef<keyof Tables<"volumes">>[] = [
  ...RELEASE_BASE_DEFS,
  {
    key: "chapter_start",
    type: "number | null",
    notes: "First chapter collected in the volume",
  },
  {
    key: "chapter_end",
    type: "number | null",
    notes: "Last chapter collected in the volume",
  },
  {
    key: "release_date",
    type: "string | null",
    notes: "YYYY-MM-DD, release in Japan",
  },
];

const ARC_LINK_DEFS = [
  {
    key: "arc_id",
    type: "string | null",
    notes: "FK → arcs.id; null for standalone filler",
  },
] as const;

const EPISODE_FIELD_DEFS: FieldDef<keyof Tables<"episodes">>[] = [
  ...RELEASE_BASE_DEFS,
  ...ARC_LINK_DEFS,
  {
    key: "air_date",
    type: "string | null",
    notes: "YYYY-MM-DD, original broadcast in Japan",
  },
];

const MOVIE_FIELD_DEFS: FieldDef<keyof Tables<"movies">>[] = [
  ...RELEASE_BASE_DEFS,
  {
    key: "release_date",
    type: "string | null",
    notes: "YYYY-MM-DD, theatrical release in Japan",
  },
];

const ARC_FIELD_DEFS: FieldDef<keyof Tables<"arcs">>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  { key: "slug", type: "string", notes: "Stable key, e.g. wano-country" },
  {
    key: "number",
    type: "number | null",
    notes:
      "Canon story order (Romance Dawn = 1), also accepted in the path; null for filler",
  },
  {
    key: "name",
    type: "object",
    notes: "CharacterNameJson shape; jp/romaji only where the wiki has them",
  },
  { key: "type", type: "string", notes: "canon or filler (anime-only)" },
  { key: "saga", type: "string | null", notes: "e.g. Wano Country Saga" },
  { key: "chapter_start", type: "number | null" },
  {
    key: "chapter_end",
    type: "number | null",
    notes: "null while the arc is running",
  },
  { key: "volume_start", type: "number | null" },
  { key: "volume_end", type: "number | null" },
  { key: "episode_start", type: "number | null" },
  {
    key: "episode_end",
    type: "number | null",
    notes: "Outer bound; use /api/episodes?arc= for the exact list",
  },
];

/** The `arc` object embedded in chapters and episodes. */
export const ARC_RELATION_FIELDS: ApiFieldRow[] = [
  {
    field: "arc",
    type: "object | null",
    notes: "Embedded arc summary: id, number, name, type",
  },
];

const WEAPON_FIELD_DEFS: FieldDef<string>[] = [
  { key: "id", type: "string", notes: "UUID primary key" },
  { key: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  { key: "slug", type: "string", notes: "Stable key, e.g. enma" },
  {
    key: "name",
    type: "object",
    notes: "CharacterNameJson shape (en, jp, romaji)",
  },
  {
    key: "category",
    type: "string",
    notes: "blade, polearm, projectile or other",
  },
  { key: "type", type: "string | null", notes: "e.g. Katana; Cursed sword" },
  {
    key: "grade",
    type: "string | null",
    notes:
      "Supreme Grade, Great Grade, Skillful Grade, Grade; null if ungraded",
  },
  { key: "meaning", type: "string | null", notes: "Meaning of the name" },
  { key: "first_chapter", type: "number | null", notes: "First appearance" },
  { key: "first_episode", type: "number | null" },
  { key: "image_url", type: "string | null" },
  {
    key: "owners",
    type: "array",
    notes: "Characters who wield or wielded it, current first",
  },
];

export const WEAPON_FIELDS = toRows(WEAPON_FIELD_DEFS);

export const RACE_FIELDS: ApiFieldRow[] = [
  { field: "id", type: "string", notes: "UUID primary key" },
  { field: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  {
    field: "slug",
    type: "string",
    notes: "e.g. fish-men; also accepted in the path and by ?race=",
  },
  { field: "name", type: "object", notes: "en, jp, romaji" },
  { field: "kind", type: "string", notes: "natural or artificial" },
  { field: "homeland", type: "string | null" },
  { field: "features", type: "string | null", notes: "Traits, ; separated" },
  { field: "first_chapter", type: "number | null" },
  { field: "first_episode", type: "number | null" },
  { field: "image_url", type: "string | null" },
  {
    field: "memberCount",
    type: "number",
    notes:
      "Characters of this race; list them with /api/characters?race={slug}",
  },
];

export const HAKI_FIELDS: ApiFieldRow[] = [
  {
    field: "slug",
    type: "string",
    notes: "observation, armament or conquerors (the id in the path)",
  },
  { field: "created_at", type: "string", notes: "ISO 8601 timestamp" },
  { field: "name", type: "object", notes: "en, jp, romaji" },
  { field: "description", type: "string" },
  { field: "sort", type: "number", notes: "Canonical order" },
  { field: "userCount", type: "number", notes: "Characters who can use it" },
  {
    field: "users",
    type: "array",
    notes: "GET /api/haki/{slug} only: id, name, image_url, status",
  },
];

export const ARC_FIELDS = toRows(ARC_FIELD_DEFS);
export const CHAPTER_FIELDS = toRows(CHAPTER_FIELD_DEFS);
export const VOLUME_FIELDS = toRows(VOLUME_FIELD_DEFS);
export const EPISODE_FIELDS = toRows(EPISODE_FIELD_DEFS);
export const MOVIE_FIELDS = toRows(MOVIE_FIELD_DEFS);

export const CHARACTER_FIELDS = toRows(CHARACTER_FIELD_DEFS);
export const BOUNTY_FIELDS = toRows(BOUNTY_FIELD_DEFS);
export const DEVIL_FRUIT_FIELDS = toRows(DEVIL_FRUIT_FIELD_DEFS);
export const SHIP_FIELDS = toRows(SHIP_FIELD_DEFS);
export const ISLAND_FIELDS = toRows(ISLAND_FIELD_DEFS);
export const AFFILIATION_FIELDS = toRows(AFFILIATION_FIELD_DEFS);

/** Relation arrays embedded in API responses (not table columns). */

export const CHARACTER_RELATION_FIELDS: ApiFieldRow[] = [
  {
    field: "bounties",
    type: "array",
    notes:
      "Bounty objects (same fields as GET /api/bounties items, without `characters`)",
  },
  {
    field: "devil_fruits",
    type: "array",
    notes: "Devil fruits eaten, current first; items below",
  },
  {
    field: "affiliations",
    type: "array",
    notes: "Crews and organizations, current first; items below",
  },
  {
    field: "races",
    type: "array",
    notes: "Races or tribes: id, slug, name, kind (natural or artificial)",
  },
  {
    field: "haki",
    type: "string[]",
    notes:
      "observation, armament, conquerors (the kinds this character can use)",
  },
  {
    field: "weapons",
    type: "array",
    notes:
      "Weapons wielded, current first (id, name, category, type, grade, image_url, is_active)",
  },
];

export const LINKED_DEVIL_FRUIT_FIELDS: ApiFieldRow[] = [
  { field: "id", type: "string", notes: "Devil fruit UUID" },
  { field: "name", type: "object | null", notes: "Localized name" },
  {
    field: "type",
    type: "string | null",
    notes: "e.g. Paramecia, Zoan, Logia",
  },
  { field: "sub_type", type: "string | null" },
  { field: "image_url", type: "string | null" },
  { field: "is_active", type: "boolean", notes: "false = former user" },
];

export const LINKED_AFFILIATION_FIELDS: ApiFieldRow[] = [
  { field: "id", type: "string", notes: "Affiliation UUID" },
  { field: "name", type: "object | null", notes: "Localized name" },
  { field: "is_active", type: "boolean", notes: "false = former member" },
];

export const LINKED_CHARACTER_FIELDS: ApiFieldRow[] = [
  { field: "id", type: "string", notes: "Character UUID" },
  { field: "name", type: "object | null", notes: "Localized name" },
  { field: "image_url", type: "string | null" },
  { field: "status", type: "string", notes: "Alive, Deceased or Unknown" },
  {
    field: "is_active",
    type: "boolean",
    notes: "false = former user / member",
  },
];

export const DEVIL_FRUIT_RELATION_FIELDS: ApiFieldRow[] = [
  {
    field: "users",
    type: "array",
    notes: "Characters who ate the fruit, current user first; items below",
  },
];

export const AFFILIATION_DETAIL_FIELDS: ApiFieldRow[] = [
  {
    field: "members",
    type: "array",
    notes:
      "GET /api/affiliations/{id} only: every member (current and former), current first",
  },
];
