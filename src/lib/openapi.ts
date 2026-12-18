import { MAX_LIMIT, MAX_OFFSET, MAX_PAGE } from "@/lib/api-params";
import { CHARACTER_SOURCES } from "@/lib/characters-catalog-url";
import { SITE_URL } from "@/lib/site";

/**
 * OpenAPI 3.1 description of the public API, served at `/openapi.json`.
 * Keep in sync with the route handlers under `src/app/api` and the selects in `lib/data.ts`.
 */

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const nullable = (type: string, extra: object = {}) => ({
  type: [type, "null"],
  ...extra,
});

const pageParams = [
  { $ref: "#/components/parameters/page" },
  { $ref: "#/components/parameters/limit" },
  { $ref: "#/components/parameters/offset" },
];

function listOperation(opts: {
  operationId: string;
  summary: string;
  description: string;
  tag: string;
  schema: string;
  extraParams?: object[];
  /** The endpoint validates some params and answers 400 for bad values. */
  validates?: boolean;
}) {
  return {
    get: {
      operationId: opts.operationId,
      summary: opts.summary,
      description: opts.description,
      tags: [opts.tag],
      parameters: [...pageParams, ...(opts.extraParams ?? [])],
      responses: {
        "200": {
          description:
            "One page of results. A page past the end returns an empty array.",
          headers: {
            "X-Total-Count": { $ref: "#/components/headers/X-Total-Count" },
            Link: { $ref: "#/components/headers/Link" },
          },
          content: {
            "application/json": {
              schema: { type: "array", items: ref(opts.schema) },
            },
          },
        },
        ...(opts.validates && {
          "400": { $ref: "#/components/responses/BadRequest" },
        }),
        "500": { $ref: "#/components/responses/ServerError" },
      },
    },
  };
}

/** `q` name search, shared by every list endpoint. */
function searchParam(description: string, example: string) {
  return {
    name: "q",
    in: "query",
    description: `${description} Case-insensitive substring match, max 120 characters. Also accepted as \`search\` or \`name\`.`,
    schema: { type: "string", maxLength: 120 },
    example,
  };
}

function detailOperation(opts: {
  operationId: string;
  summary: string;
  description: string;
  tag: string;
  schema: string;
}) {
  return {
    get: {
      operationId: opts.operationId,
      summary: opts.summary,
      description: opts.description,
      tags: [opts.tag],
      parameters: [{ $ref: "#/components/parameters/id" }],
      responses: {
        "200": {
          description: "The resource.",
          content: { "application/json": { schema: ref(opts.schema) } },
        },
        "400": { $ref: "#/components/responses/BadRequest" },
        "404": { $ref: "#/components/responses/NotFound" },
        "500": { $ref: "#/components/responses/ServerError" },
      },
    },
  };
}

/** Chapters, volumes, episodes and movies: listed in release order, fetched by UUID or number. */
function releaseOperations(opts: {
  resource: string;
  singular: string;
  plural: string;
  tag: string;
  schema: string;
  example: string;
  exampleNumber: number;
  /** Extra list filters; the list then also documents 400. */
  filters?: object[];
  /** Overrides the default "in release order" list description. */
  listDescription?: string;
  /** What the number in the path means, when not "its number". */
  numberNote?: string;
}) {
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return {
    [`/api/${opts.resource}`]: listOperation({
      operationId: `list${cap(opts.schema)}s`,
      summary: `List ${opts.plural}`,
      description:
        opts.listDescription ??
        `${cap(opts.plural)} in release order (\`number\` ascending). Search titles with \`q\`.`,
      tag: opts.tag,
      schema: opts.schema,
      validates: Boolean(opts.filters?.length),
      extraParams: [
        searchParam(
          "Filter by English, Japanese or romaji title.",
          opts.example,
        ),
        ...(opts.filters ?? []),
      ],
    }),
    [`/api/${opts.resource}/{id}`]: {
      get: {
        operationId: `get${cap(opts.schema)}`,
        summary: `Get a ${opts.singular}`,
        description: `A single ${opts.singular} by UUID or by its number, e.g. \`/api/${opts.resource}/${opts.exampleNumber}\`. Same shape as a list item.`,
        tags: [opts.tag],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: `UUID of the ${opts.singular}, or ${opts.numberNote ?? "its number"} (a positive integer).`,
            schema: {
              oneOf: [
                { type: "string", format: "uuid" },
                { type: "string", pattern: "^[1-9][0-9]{0,5}$" },
              ],
            },
            example: String(opts.exampleNumber),
          },
        ],
        responses: {
          "200": {
            description: `The ${opts.singular}.`,
            content: { "application/json": { schema: ref(opts.schema) } },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
  };
}

/** Columns every release schema shares. */
/** `?arc=` on chapters and episodes. */
const arcFilter = {
  name: "arc",
  in: "query",
  description:
    "Only items in this arc: its UUID (from `/api/arcs`, works for filler arcs too) or a canon arc's number (`31` = Wano Country Arc). Anything else answers 400.",
  schema: { type: "string" },
  example: "31",
};

/** The arc embedded in chapters and episodes. */
const arcLink = {
  arc_id: nullable("string", {
    format: "uuid",
    description: "The arc this belongs to; `null` for standalone filler.",
  }),
  arc: {
    oneOf: [ref("ArcRef"), { type: "null" }],
    description: "Summary of the arc, same as `arc_id`.",
  },
};

const releaseBase = {
  id: { type: "string", format: "uuid" },
  created_at: { type: "string", format: "date-time" },
  number: { type: "integer", minimum: 1 },
  name: ref("LocalizedName"),
};

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "One Piece API",
    version: "1.0.0",
    description:
      "Free, read-only REST API for the One Piece manga/anime: characters, races, devil fruits, haki, bounties, ships, islands, affiliations, weapons, and the release catalog (manga chapters and volumes, anime episodes, movies, story arcs). No API key or authentication. CORS is enabled for every origin, so it can be called straight from the browser. List endpoints return a plain JSON array; pagination metadata is in the `X-Total-Count` and `Link` response headers. Fair use: 3,000 requests per minute per IP; above that the edge answers `429 Too Many Requests`.",
    license: {
      name: "MIT",
      url: "https://github.com/akanyane/one-piece-api/blob/main/LICENSE",
    },
  },
  externalDocs: {
    description: "Human-readable documentation",
    url: `${SITE_URL}/documentation`,
  },
  servers: [{ url: SITE_URL }],
  // No authentication: every endpoint is public.
  security: [],
  tags: [
    {
      name: "Characters",
      description:
        "Named characters with their bounties, devil fruits and affiliations.",
    },
    { name: "Devil Fruits", description: "Devil fruits and their models." },
    {
      name: "Haki",
      description: "The three kinds of haki and who can use them.",
    },
    {
      name: "Races",
      description:
        "Races and tribes (Fish-Men, Minks, Giants…), natural or artificial.",
    },
    { name: "Bounties", description: "Bounties issued on characters." },
    { name: "Ships", description: "Pirate, Marine and other vessels." },
    { name: "Islands", description: "Islands, kingdoms and locations." },
    { name: "Affiliations", description: "Crews and organizations." },
    {
      name: "Weapons",
      description:
        "Swords, polearms, guns and other weapons, with sword grades and who wields them.",
    },
    { name: "Chapters", description: "Manga chapters." },
    { name: "Volumes", description: "Manga volumes (tankōbon)." },
    { name: "Episodes", description: "Anime episodes." },
    { name: "Movies", description: "Theatrical films." },
    {
      name: "Arcs",
      description:
        "Story arcs: canon arcs in story order and anime-only filler arcs.",
    },
    { name: "Meta", description: "Discovery endpoints." },
  ],
  paths: {
    "/api": {
      get: {
        operationId: "getIndex",
        summary: "Endpoint map",
        description: "Absolute URLs of every resource endpoint.",
        tags: ["Meta"],
        responses: {
          "200": {
            description: "Map of resource name to endpoint URL.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  additionalProperties: { type: "string", format: "uri" },
                },
              },
            },
          },
        },
      },
    },
    "/api/characters": listOperation({
      operationId: "listCharacters",
      summary: "List characters",
      description:
        "Characters, newest first, each with their bounties, devil fruits and affiliations. Filter by name with `q`, age with `ageBand`, `status`, current affiliation, current devil fruit, `hasDevilFruit`, `haki`, `race` or the arc they debuted in (`debutArc`). Canon characters only unless `canon=false`, `canon=all` or a non-canon `source`. Filters combine with AND. An invalid value answers 400.",
      tag: "Characters",
      schema: "Character",
      validates: true,
      extraParams: [
        searchParam("Filter by English, Japanese or romaji name.", "luffy"),
        {
          name: "ageBand",
          in: "query",
          description:
            "Only characters whose known age falls in this band. Characters with an unknown age are excluded unless `all`.",
          schema: {
            type: "string",
            enum: ["all", "0-12", "13-17", "18-29", "30-59", "60+"],
            default: "all",
          },
        },
        {
          name: "status",
          in: "query",
          description: "Only characters with this status. Case-insensitive.",
          schema: { type: "string", enum: ["alive", "deceased", "unknown"] },
        },
        {
          name: "affiliation",
          in: "query",
          description:
            "Affiliation id (from `/api/affiliations`). Only its current members; former members are excluded.",
          schema: { type: "string", format: "uuid" },
          example: "f7715d6d-cc3f-4290-824c-9a3e6ae2d4a0",
        },
        {
          name: "devilFruit",
          in: "query",
          description:
            "Devil fruit id (from `/api/devil-fruits`). Only its current user; former users are excluded. Can't be combined with `hasDevilFruit=false`.",
          schema: { type: "string", format: "uuid" },
          example: "87512161-c1cd-42a1-85cd-9904b23d31c5",
        },
        {
          name: "hasDevilFruit",
          in: "query",
          description:
            "`true`: only characters who currently have a devil fruit. `false`: only those who don't.",
          schema: { type: "string", enum: ["true", "false"] },
        },
        {
          name: "haki",
          in: "query",
          description:
            "Only characters who can use this haki. `conqueror` and `supreme-king` also mean `conquerors`.",
          schema: {
            type: "string",
            enum: ["observation", "armament", "conquerors"],
          },
        },
        {
          name: "debutArc",
          in: "query",
          description:
            "Only characters who debuted in this arc: its UUID or a canon arc number (`31` = Wano Country). Uses `first_chapter`, or `first_episode` for filler arcs.",
          schema: { type: "string" },
          example: "31",
        },
        {
          name: "race",
          in: "query",
          description:
            "Only characters of this race, by slug (from `/api/races`). An unknown slug returns an empty list.",
          schema: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
          example: "fish-men",
        },
        {
          name: "canon",
          in: "query",
          description:
            "`true` (default): canon characters only. `false`: only non-canon ones (movies, anime-only filler, games, novels, stage shows). `all`: both.",
          schema: {
            type: "string",
            enum: ["true", "false", "all"],
            default: "true",
          },
        },
        {
          name: "source",
          in: "query",
          description:
            "Only non-canon characters from this source: `anime` (anime-only filler episodes), `movie`, `special` (TV specials and OVAs), `game`, `novel`, `stage` (stage shows, attractions and events), `live-action` or `other`. Implies `canon=false`; combined with `canon=true` it answers 400.",
          schema: {
            type: "string",
            enum: [...CHARACTER_SOURCES],
          },
          example: "movie",
        },
      ],
    }),
    "/api/characters/{id}": detailOperation({
      operationId: "getCharacter",
      summary: "Get a character",
      description:
        "A single character with their bounties, devil fruits and affiliations.",
      tag: "Characters",
      schema: "Character",
    }),
    "/api/devil-fruits": listOperation({
      operationId: "listDevilFruits",
      summary: "List devil fruits",
      description:
        "Devil fruits, newest first, each with the characters who ate it (`users`). Search by name or Zoan model with `q`. Canon fruits only unless `canon=false` or `canon=all`. An invalid `canon` answers 400.",
      tag: "Devil Fruits",
      schema: "DevilFruit",
      extraParams: [
        searchParam("Filter by fruit name or Zoan model name.", "nika"),
        {
          name: "canon",
          in: "query",
          description:
            "`true` (default): canon fruits only. `false`: only non-canon ones (movies, anime-only filler). `all`: both.",
          schema: {
            type: "string",
            enum: ["true", "false", "all"],
            default: "true",
          },
        },
      ],
    }),
    "/api/races": listOperation({
      operationId: "listRaces",
      summary: "List races",
      description:
        "Races and tribes, most populous first, with how many characters belong to each (`memberCount`). Filter by `kind`; an invalid value answers 400.",
      tag: "Races",
      schema: "Race",
      validates: true,
      extraParams: [
        searchParam("Filter by English, Japanese or romaji name.", "mink"),
        {
          name: "kind",
          in: "query",
          description: "Only natural or only artificial races.",
          schema: { type: "string", enum: ["natural", "artificial"] },
        },
      ],
    }),
    "/api/races/{id}": {
      get: {
        operationId: "getRace",
        summary: "Get a race",
        description:
          "A single race by UUID or slug (`/api/races/fish-men`), same shape as a list item. Its members: `/api/characters?race={slug}`.",
        tags: ["Races"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "UUID of the race, or its slug.",
            schema: {
              oneOf: [
                { type: "string", format: "uuid" },
                { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
              ],
            },
            example: "fish-men",
          },
        ],
        responses: {
          "200": {
            description: "The race.",
            content: { "application/json": { schema: ref("Race") } },
          },
          "400": { $ref: "#/components/responses/BadRequest" },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/api/haki": listOperation({
      operationId: "listHaki",
      summary: "List haki",
      description:
        "The three kinds of haki (Observation, Armament, Conqueror's), with how many characters can use each (`userCount`).",
      tag: "Haki",
      schema: "Haki",
      extraParams: [
        searchParam("Filter by English, Japanese or romaji name.", "armament"),
      ],
    }),
    "/api/haki/{slug}": {
      get: {
        operationId: "getHaki",
        summary: "Get a haki",
        description:
          "One kind of haki with every character who can use it (`users`).",
        tags: ["Haki"],
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            description: "The kind of haki.",
            schema: {
              type: "string",
              enum: ["observation", "armament", "conquerors"],
            },
          },
        ],
        responses: {
          "200": {
            description: "The haki and its users.",
            content: { "application/json": { schema: ref("HakiDetail") } },
          },
          "404": { $ref: "#/components/responses/NotFound" },
          "500": { $ref: "#/components/responses/ServerError" },
        },
      },
    },
    "/api/devil-fruits/{id}": detailOperation({
      operationId: "getDevilFruit",
      summary: "Get a devil fruit",
      description:
        "A single devil fruit with its `users`, same shape as a list item.",
      tag: "Devil Fruits",
      schema: "DevilFruit",
    }),
    "/api/bounties": listOperation({
      operationId: "listBounties",
      summary: "List bounties",
      description:
        "Bounties with a summary of the character they belong to. A character can have several bounties; superseded, revoked or void ones have `is_active: false`. Bounties of canon characters only unless `canon=false` or `canon=all`. An invalid `canon` answers 400.",
      tag: "Bounties",
      schema: "Bounty",
      extraParams: [
        searchParam("Filter by the bounty holder's name.", "luffy"),
        {
          name: "isActive",
          in: "query",
          description:
            "`true` for current bounties only, `false` for superseded, revoked or void ones only. Omit for both.",
          schema: { type: "boolean" },
        },
        {
          name: "sort",
          in: "query",
          description:
            "`high` = largest amount first, `low` = smallest first, `newest` = most recently added.",
          schema: {
            type: "string",
            enum: ["newest", "high", "low"],
            default: "newest",
          },
        },
        {
          name: "canon",
          in: "query",
          description:
            "`true` (default): bounties of canon characters only. `false`: only of non-canon ones (movies, anime-only filler, games…). `all`: both.",
          schema: {
            type: "string",
            enum: ["true", "false", "all"],
            default: "true",
          },
        },
      ],
    }),
    "/api/bounties/{id}": detailOperation({
      operationId: "getBounty",
      summary: "Get a bounty",
      description: "A single bounty, same shape as a list item.",
      tag: "Bounties",
      schema: "Bounty",
    }),
    "/api/ships": listOperation({
      operationId: "listShips",
      summary: "List ships",
      description: "Ships, newest first.",
      tag: "Ships",
      schema: "Ship",
      extraParams: [searchParam("Filter by ship name.", "sunny")],
    }),
    "/api/ships/{id}": detailOperation({
      operationId: "getShip",
      summary: "Get a ship",
      description: "A single ship, same shape as a list item.",
      tag: "Ships",
      schema: "Ship",
    }),
    "/api/islands": listOperation({
      operationId: "listIslands",
      summary: "List islands",
      description: "Islands, newest first.",
      tag: "Islands",
      schema: "Island",
      extraParams: [searchParam("Filter by island name.", "wano")],
    }),
    "/api/islands/{id}": detailOperation({
      operationId: "getIsland",
      summary: "Get an island",
      description: "A single island, same shape as a list item.",
      tag: "Islands",
      schema: "Island",
    }),
    "/api/affiliations": listOperation({
      operationId: "listAffiliations",
      summary: "List affiliations",
      description:
        "Crews and organizations, biggest first (by number of linked characters).",
      tag: "Affiliations",
      schema: "Affiliation",
      extraParams: [
        searchParam("Filter by crew or organization name.", "straw hat"),
      ],
    }),
    "/api/affiliations/{id}": detailOperation({
      operationId: "getAffiliation",
      summary: "Get an affiliation",
      description:
        "A single affiliation with its `memberCount` and every member (`members`).",
      tag: "Affiliations",
      schema: "AffiliationDetail",
    }),
    "/api/weapons": listOperation({
      operationId: "listWeapons",
      summary: "List weapons",
      description:
        "Weapons, best sword grades first (Supreme Grade → Grade, then ungraded), each with the characters who wield or wielded it (`owners`). Filter by `category` or `grade`; an invalid value answers 400.",
      tag: "Weapons",
      schema: "Weapon",
      validates: true,
      extraParams: [
        searchParam("Filter by English, Japanese or romaji name.", "enma"),
        {
          name: "category",
          in: "query",
          description: "Only weapons of this kind.",
          schema: {
            type: "string",
            enum: ["blade", "polearm", "projectile", "other"],
          },
        },
        {
          name: "grade",
          in: "query",
          description:
            "Only blades of this grade. `supreme`, `great`, `skillful` or `grade` (the full name, e.g. `Supreme Grade`, also works).",
          schema: {
            type: "string",
            enum: ["supreme", "great", "skillful", "grade"],
          },
        },
      ],
    }),
    "/api/weapons/{id}": detailOperation({
      operationId: "getWeapon",
      summary: "Get a weapon",
      description:
        "A single weapon with its `owners`, same shape as a list item.",
      tag: "Weapons",
      schema: "Weapon",
    }),
    ...releaseOperations({
      resource: "chapters",
      singular: "chapter",
      plural: "chapters",
      tag: "Chapters",
      schema: "Chapter",
      example: "romance dawn",
      exampleNumber: 1000,
      filters: [arcFilter],
    }),
    ...releaseOperations({
      resource: "volumes",
      singular: "volume",
      plural: "volumes",
      tag: "Volumes",
      schema: "Volume",
      example: "romance dawn",
      exampleNumber: 1,
    }),
    ...releaseOperations({
      resource: "episodes",
      singular: "episode",
      plural: "episodes",
      tag: "Episodes",
      schema: "Episode",
      example: "luffy",
      exampleNumber: 1000,
      filters: [arcFilter],
    }),
    ...releaseOperations({
      resource: "movies",
      singular: "movie",
      plural: "movies",
      tag: "Movies",
      schema: "Movie",
      example: "film red",
      exampleNumber: 15,
    }),
    ...releaseOperations({
      resource: "arcs",
      singular: "arc",
      plural: "arcs",
      tag: "Arcs",
      schema: "Arc",
      example: "wano",
      exampleNumber: 31,
      numberNote: "a canon arc's number",
      listDescription:
        "Story arcs in anime order (by first episode), so filler arcs sit between the canon arcs they aired with. Canon arcs have a `number` in story order; filler arcs have `number: null`. Filter with `type`; search names with `q`.",
      filters: [
        {
          name: "type",
          in: "query",
          description: "Only canon or only filler (anime-only) arcs.",
          schema: { type: "string", enum: ["canon", "filler"] },
        },
      ],
    }),
  },
  components: {
    headers: {
      "X-Total-Count": {
        description:
          "Total number of items matching the query, across all pages.",
        schema: { type: "integer", minimum: 0 },
        example: 50,
      },
      Link: {
        description:
          'RFC 8288 pagination links: `first` and `last` always, `prev` and `next` when they exist. Other query params are kept, e.g. `<https://www.onepieceapi.com/api/ships?page=2&limit=20>; rel="next"`. Requests that used `offset` get offset links (`?offset=40&limit=20`).',
        schema: { type: "string" },
      },
    },
    parameters: {
      id: {
        name: "id",
        in: "path",
        required: true,
        description: "UUID of the resource, from a list response.",
        schema: { type: "string", format: "uuid" },
      },
      page: {
        name: "page",
        in: "query",
        description: "1-based page number.",
        schema: { type: "integer", minimum: 1, maximum: MAX_PAGE, default: 1 },
      },
      offset: {
        name: "offset",
        in: "query",
        description:
          "Rows to skip, as an alternative to `page`; wins when both are given. The `Link` header then pages with `offset` too.",
        schema: {
          type: "integer",
          minimum: 0,
          maximum: MAX_OFFSET,
          default: 0,
        },
      },
      limit: {
        name: "limit",
        in: "query",
        description: "Items per page.",
        schema: {
          type: "integer",
          minimum: 1,
          maximum: MAX_LIMIT,
          default: 20,
        },
      },
    },
    responses: {
      BadRequest: {
        description:
          'Malformed input, e.g. an id that is not a UUID (`{ "error": "Invalid id" }`) or an invalid filter value.',
        content: { "application/json": { schema: ref("Error") } },
      },
      NotFound: {
        description: "No resource with that id.",
        content: { "application/json": { schema: ref("Error") } },
      },
      ServerError: {
        description: "Unexpected server error.",
        content: { "application/json": { schema: ref("Error") } },
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: { error: { type: "string" } },
      },
      LocalizedName: {
        type: "object",
        description:
          "Name in English, Japanese and romaji. Any key may be missing.",
        properties: {
          en: nullable("string", { example: "Monkey D. Luffy" }),
          jp: nullable("string", { example: "モンキー・D・ルフィ" }),
          romaji: nullable("string", { example: "Monkī Dī Rufi" }),
        },
      },
      Birthday: {
        type: "object",
        properties: {
          day: { type: "integer", minimum: 1, maximum: 31 },
          month: { type: "integer", minimum: 1, maximum: 12 },
          label: {
            type: "object",
            properties: { en: { type: "string", example: "May 5th" } },
          },
          trivia: {},
        },
      },
      CharacterBounty: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          amount: nullable("integer", { description: "In berries." }),
          is_active: { type: "boolean" },
          character_id: nullable("string", { format: "uuid" }),
          created_at: { type: "string", format: "date-time" },
        },
      },
      Character: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          name: ref("LocalizedName"),
          age: nullable("integer"),
          status: { type: "string", enum: ["Alive", "Deceased", "Unknown"] },
          height: nullable("integer", { description: "In centimeters." }),
          blood_type: {
            type: "string",
            description: "World Government blood type, or `Unknown`.",
            example: "F",
          },
          birthday: { oneOf: [ref("Birthday"), { type: "null" }] },
          image_url: nullable("string", { format: "uri" }),
          canon: {
            type: "boolean",
            description:
              "`false` for characters from movies, anime-only filler, games, novels or stage shows; `extra_data.first_appearance` names the work.",
          },
          source: {
            type: ["string", "null"],
            enum: [...CHARACTER_SOURCES, null],
            description:
              "Where a non-canon character comes from: `anime` (anime-only filler episodes), `movie`, `special` (TV specials and OVAs), `game`, `novel`, `stage` (stage shows, attractions and events), `live-action` or `other`. `null` for canon characters.",
          },
          extra_data: {
            type: ["object", "null"],
            properties: {
              origin: nullable("string"),
              epithet: nullable("string"),
              occupation: nullable("string"),
              affiliation: nullable("string"),
              first_appearance: nullable("string"),
            },
          },
          bounties: { type: "array", items: ref("CharacterBounty") },
          devil_fruits: {
            type: "array",
            description:
              "Devil fruits this character has eaten. `is_active: false` = a former user. Current first.",
            items: ref("LinkedDevilFruit"),
          },
          affiliations: {
            type: "array",
            description:
              "Crews and organizations, current first (`is_active: false` = former member).",
            items: ref("LinkedAffiliation"),
          },
          weapons: {
            type: "array",
            description:
              "Weapons this character wields or wielded, current first (`is_active: false` = former owner).",
            items: ref("LinkedWeapon"),
          },
          haki: {
            type: "array",
            description:
              "Kinds of haki this character can use, in canonical order.",
            items: {
              type: "string",
              enum: ["observation", "armament", "conquerors"],
            },
          },
          first_chapter: nullable("integer", {
            minimum: 0,
            description:
              "Manga debut (from `extra_data.first_appearance`); `null` for anime-, SBS- or novel-only debuts and for non-canon characters.",
          }),
          first_episode: nullable("integer", {
            minimum: 0,
            description: "Anime debut, when there is one.",
          }),
          races: {
            type: "array",
            description:
              "Races or tribes this character belongs to (some have several, e.g. Franky).",
            items: ref("LinkedRace"),
          },
        },
      },
      LinkedRace: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          slug: { type: "string", example: "fish-men" },
          name: ref("LocalizedName"),
          kind: { type: "string", enum: ["natural", "artificial"] },
        },
      },
      Race: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          slug: { type: "string", example: "mink-tribe" },
          name: ref("LocalizedName"),
          kind: {
            type: "string",
            enum: ["natural", "artificial"],
            description:
              "`artificial` for made races: Pacifista, Homies, Zombies…",
          },
          homeland: nullable("string", { example: "Zou" }),
          features: nullable("string", {
            description: "Distinguishing traits, `; `-separated.",
          }),
          first_chapter: nullable("integer", { minimum: 0 }),
          first_episode: nullable("integer", { minimum: 0 }),
          image_url: nullable("string", { format: "uri" }),
          memberCount: {
            type: "integer",
            description:
              "Characters of this race; list them with `/api/characters?race={slug}`.",
          },
        },
      },
      Haki: {
        type: "object",
        properties: {
          slug: {
            type: "string",
            enum: ["observation", "armament", "conquerors"],
          },
          created_at: { type: "string", format: "date-time" },
          name: ref("LocalizedName"),
          description: { type: "string" },
          sort: { type: "integer" },
          userCount: {
            type: "integer",
            description: "Characters who can use it.",
          },
        },
      },
      HakiDetail: {
        allOf: [
          ref("Haki"),
          {
            type: "object",
            properties: {
              users: {
                type: "array",
                description: "Every character who can use it, by name.",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string", format: "uuid" },
                    name: ref("LocalizedName"),
                    image_url: nullable("string", { format: "uri" }),
                    status: { type: "string" },
                  },
                },
              },
            },
          },
        ],
      },
      LinkedWeapon: {
        type: "object",
        required: ["id", "is_active"],
        properties: {
          id: { type: "string", format: "uuid" },
          name: ref("LocalizedName"),
          category: {
            type: "string",
            enum: ["blade", "polearm", "projectile", "other"],
          },
          type: nullable("string", { example: "Katana" }),
          grade: nullable("string", {
            enum: [
              "Supreme Grade",
              "Great Grade",
              "Skillful Grade",
              "Grade",
              null,
            ],
          }),
          image_url: nullable("string", { format: "uri" }),
          is_active: {
            type: "boolean",
            description: "`true` while the character still holds it.",
          },
        },
      },
      Weapon: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          slug: { type: "string", example: "enma" },
          name: ref("LocalizedName"),
          category: {
            type: "string",
            enum: ["blade", "polearm", "projectile", "other"],
          },
          type: nullable("string", {
            description:
              "Free text from the wiki, e.g. `Katana; Cursed sword`.",
            example: "Katana",
          }),
          grade: nullable("string", {
            description:
              "Blade grade, best first: Supreme Grade (12), Great Grade (21), Skillful Grade (50), Grade (50). `null` when ungraded.",
            enum: [
              "Supreme Grade",
              "Great Grade",
              "Skillful Grade",
              "Grade",
              null,
            ],
          }),
          meaning: nullable("string", {
            description: "What the Japanese name means.",
            example: "King of Hell",
          }),
          first_chapter: nullable("integer", {
            minimum: 0,
            description:
              "First manga appearance (0 = the Strong World chapter).",
          }),
          first_episode: nullable("integer", { minimum: 0 }),
          image_url: nullable("string", { format: "uri" }),
          owners: {
            type: "array",
            description:
              "Characters who wield or wielded it, current first (`is_active: false` = former owner).",
            items: ref("LinkedCharacter"),
          },
        },
      },
      LinkedDevilFruit: {
        type: "object",
        required: ["id", "is_active"],
        properties: {
          id: { type: "string", format: "uuid" },
          name: ref("LocalizedName"),
          type: nullable("string", { example: "Paramecia" }),
          sub_type: nullable("string"),
          image_url: nullable("string", { format: "uri" }),
          is_active: {
            type: "boolean",
            description: "`true` for the current user of the fruit.",
          },
        },
      },
      LinkedAffiliation: {
        type: "object",
        required: ["id", "is_active"],
        properties: {
          id: { type: "string", format: "uuid" },
          name: ref("LocalizedName"),
          is_active: {
            type: "boolean",
            description: "`true` for a current member.",
          },
        },
      },
      LinkedCharacter: {
        type: "object",
        required: ["id", "is_active"],
        properties: {
          id: { type: "string", format: "uuid" },
          name: ref("LocalizedName"),
          image_url: nullable("string", { format: "uri" }),
          status: { type: "string", enum: ["Alive", "Deceased", "Unknown"] },
          is_active: {
            type: "boolean",
            description: "`false` for a former user or member.",
          },
        },
      },
      DevilFruit: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          name: ref("LocalizedName"),
          model: {
            oneOf: [ref("LocalizedName"), { type: "null" }],
            description: "Zoan model, when the fruit has one.",
          },
          type: nullable("string", {
            enum: ["Paramecia", "Zoan", "Logia", "Unknown", null],
          }),
          sub_type: nullable("string", { example: "Mythical" }),
          image_url: nullable("string", { format: "uri" }),
          canon: {
            type: "boolean",
            description:
              "`false` for fruits from movies or anime-only filler (e.g. the Uta Uta no Mi).",
          },
          users: {
            type: "array",
            description:
              "Characters who have eaten this fruit, current user first.",
            items: ref("LinkedCharacter"),
          },
        },
      },
      Bounty: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          amount: nullable("integer", { description: "In berries." }),
          is_active: { type: "boolean" },
          character_id: nullable("string", { format: "uuid" }),
          characters: {
            type: ["object", "null"],
            properties: {
              name: ref("LocalizedName"),
              status: { type: "string" },
              image_url: nullable("string", { format: "uri" }),
            },
          },
        },
      },
      Ship: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          name: ref("LocalizedName"),
          type: nullable("string", { example: "Brigantine" }),
          status: { type: "string", enum: ["Active", "Destroyed", "Unknown"] },
          image_url: nullable("string", { format: "uri" }),
          extra_data: {
            type: ["object", "null"],
            properties: {
              affiliation: nullable("string"),
              first_appearance: nullable("string"),
              height: nullable("string"),
              length: nullable("string"),
            },
          },
        },
      },
      Island: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          name: ref("LocalizedName"),
          sea: nullable("string", {
            description:
              "The sea or region the island is in. `null` when the series never says (e.g. Rommel Kingdom).",
            enum: [
              "East Blue",
              "West Blue",
              "North Blue",
              "South Blue",
              "Paradise",
              "New World",
              "Grand Line",
              "Calm Belt",
              "Red Line",
              "Sky",
              null,
            ],
            example: "Paradise",
          }),
          image_url: nullable("string", { format: "uri" }),
          extra_data: {
            type: ["object", "null"],
            properties: {
              type: nullable("string"),
              population: nullable("string"),
              affiliation: nullable("string"),
              first_appearance: nullable("string"),
            },
          },
        },
      },
      Affiliation: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          updated_at: nullable("string", { format: "date-time" }),
          name: ref("LocalizedName"),
          memberCount: {
            type: "integer",
            description: "Number of characters linked to this affiliation.",
          },
        },
      },
      Chapter: {
        type: "object",
        properties: {
          ...releaseBase,
          ...arcLink,
          release_date: nullable("string", {
            format: "date",
            description: "Weekly Shōnen Jump release in Japan.",
            example: "1997-07-19",
          }),
        },
      },
      Volume: {
        type: "object",
        properties: {
          ...releaseBase,
          chapter_start: nullable("integer", {
            description: "First chapter collected in the volume.",
            example: 1,
          }),
          chapter_end: nullable("integer", {
            description: "Last chapter collected in the volume.",
            example: 8,
          }),
          release_date: nullable("string", {
            format: "date",
            description: "Release in Japan.",
            example: "1997-12-24",
          }),
        },
      },
      Episode: {
        type: "object",
        properties: {
          ...releaseBase,
          ...arcLink,
          air_date: nullable("string", {
            format: "date",
            description: "Original broadcast in Japan.",
            example: "1999-10-20",
          }),
        },
      },
      Movie: {
        type: "object",
        properties: {
          ...releaseBase,
          release_date: nullable("string", {
            format: "date",
            description: "Theatrical release in Japan.",
            example: "2022-08-06",
          }),
        },
      },
      ArcRef: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          number: nullable("integer", { minimum: 1 }),
          name: ref("LocalizedName"),
          type: { type: "string", enum: ["canon", "filler"] },
        },
      },
      Arc: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          created_at: { type: "string", format: "date-time" },
          slug: { type: "string", example: "wano-country" },
          number: nullable("integer", {
            minimum: 1,
            description:
              "Story order of a canon arc (Romance Dawn = 1); `null` for filler arcs.",
          }),
          name: ref("LocalizedName"),
          type: { type: "string", enum: ["canon", "filler"] },
          saga: nullable("string", {
            example: "Wano Country Saga",
            description: "The saga a canon arc belongs to; `null` for filler.",
          }),
          chapter_start: nullable("integer"),
          chapter_end: nullable("integer", {
            description: "`null` while the arc is running (or for filler).",
          }),
          volume_start: nullable("integer"),
          volume_end: nullable("integer"),
          episode_start: nullable("integer"),
          episode_end: nullable("integer", {
            description:
              "Outer bound: filler episodes in between belong to other arcs or none. Use `/api/episodes?arc=` for the exact list.",
          }),
        },
      },
      AffiliationDetail: {
        allOf: [
          ref("Affiliation"),
          {
            type: "object",
            properties: {
              members: {
                type: "array",
                description:
                  "Every linked character (current and former), current members first.",
                items: ref("LinkedCharacter"),
              },
            },
          },
        ],
      },
    },
  },
} as const;
