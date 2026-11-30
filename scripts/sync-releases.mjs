// Sync manga chapters and volumes, anime episodes and movies from the One
// Piece Wiki (onepiece.fandom.com api.php) into Supabase.
//
// Usage: pnpm sync:releases [--dry-run] [--out=rows.json] [chapters,volumes,episodes,movies]
//
// Rows are upserted on `number`, so re-running only adds new releases and
// refreshes changed titles; nothing is deleted. Unreleased entries (wiki pages
// for upcoming chapters, "TBA" titles, future dates) are skipped. Needs
// SUPABASE_URL and SUPABASE_SECRET_KEY; with REVALIDATE_SECRET it also purges
// the API cache for the synced resources afterwards.

const WIKI_API = "https://onepiece.fandom.com/api.php";
const USER_AGENT = "one-piece-api-sync/1.0 (+https://www.onepieceapi.com)";
// Arcs last: they link the chapters and episodes synced before them.
const ALL = ["chapters", "volumes", "episodes", "movies", "arcs"];

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const only = args.find((a) => !a.startsWith("--"));
const resources = only ? only.split(",").map((s) => s.trim()) : ALL;
const unknown = resources.filter((r) => !ALL.includes(r));
if (unknown.length > 0) {
  console.error(`Unknown resource(s): ${unknown.join(", ")}`);
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY;
if (!dryRun && (!SUPABASE_URL || !SUPABASE_KEY)) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env).");
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** POST to the wiki API (form-encoded, so long title lists fit), with retries. */
async function wiki(params) {
  const body = new URLSearchParams({
    ...params,
    format: "json",
    formatversion: "2",
  });
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(WIKI_API, {
        method: "POST",
        body,
        headers: { "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt >= 4) throw error;
      console.warn(`wiki retry ${attempt + 1}: ${error.message}`);
      await sleep(2000 * (attempt + 1));
    }
  }
}

/** Wikitext of pages by title, 50 per request. Missing pages are left out. */
async function pages(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const d = await wiki({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const p of d.query.pages) {
      if (!p.missing) out.set(p.title, p.revisions[0].slots.main.content);
    }
    await sleep(300);
  }
  return out;
}

/** "Chapter 1", "Chapter 2", … until a whole batch of 50 is missing. */
async function numberedPages(prefix) {
  const out = new Map();
  for (let start = 1; ; start += 50) {
    const titles = Array.from(
      { length: 50 },
      (_, i) => `${prefix} ${start + i}`,
    );
    const batch = await pages(titles);
    for (const [title, text] of batch) {
      out.set(Number(title.slice(prefix.length + 1)), text);
    }
    if (batch.size === 0) return out;
  }
}

/** Expands `{{Template|<prefix> n}}` for every n, 100 per request. */
async function expandEach(template, prefix, numbers) {
  const out = new Map();
  for (let i = 0; i < numbers.length; i += 100) {
    const text = numbers
      .slice(i, i + 100)
      .map((n) => `${n}@@{{${template}|${prefix}${n}}}`)
      .join("\n");
    const d = await wiki({ action: "expandtemplates", prop: "wikitext", text });
    for (const line of d.expandtemplates.wikitext.split("\n")) {
      const [n, value] = line.split("@@");
      if (value !== undefined) out.set(Number(n), value.trim());
    }
    await sleep(300);
  }
  return out;
}

/** Splits on `sep` outside of `{{…}}` and `[[…]]`. */
function splitTopLevel(text, sep) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === "{{" || two === "[[") {
      depth++;
      cur += two;
      i++;
    } else if ((two === "}}" || two === "]]") && depth > 0) {
      depth--;
      cur += two;
      i++;
    } else if (text[i] === sep && depth === 0) {
      parts.push(cur);
      cur = "";
    } else {
      cur += text[i];
    }
  }
  parts.push(cur);
  return parts;
}

/** Positional and named parts of the first `{{<name>|…}}` at or after `from`, or null. */
function templateParts(text, name, from = 0) {
  const start = text.indexOf(`{{${name}`, from);
  if (start < 0) return null;
  let depth = 0;
  let end = start;
  for (; end < text.length; end++) {
    if (text.startsWith("{{", end)) {
      depth++;
      end++;
    } else if (text.startsWith("}}", end)) {
      depth--;
      end++;
      if (depth === 0) break;
    }
  }
  const body = text.slice(start + 2 + name.length, end - 1);
  return splitTopLevel(body, "|").slice(1);
}

/** Named fields of the first `{{<name> …}}` infobox, raw wikitext values. */
function infobox(text, name) {
  const parts = templateParts(text, name);
  if (!parts) return null;
  const fields = {};
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq > 0) fields[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return fields;
}

/** Wikitext → plain text: Ruby keeps its base text, links keep their label. */
function clean(value) {
  if (!value) return "";
  let s = value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[\s\S]*?<\/ref>/g, "");
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{Ruby\|([^|{}]*)\|[^{}]*\}\}/gi, "$1")
      .replace(/\{\{-\}\}/g, " ")
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
      .replace(/\{\{[^{}]*\}\}/g, "");
  }
  return s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** First "Month D, YYYY" in the text as YYYY-MM-DD, or null. */
function parseDate(value) {
  const m = clean(value).match(
    /([A-Za-z]+) (\d{1,2})(?:st|nd|rd|th)?, (\d{4})/,
  );
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase());
  if (month < 0) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

const released = (date) => date !== null && date <= today;
const isTba = (s) => !s || /^(TBA|TBD|N\/A)$/i.test(s);

function localized(en, jp, romaji) {
  return { en: en || null, jp: jp || null, romaji: romaji || null };
}

async function chapters() {
  const texts = await numberedPages("Chapter");
  const dates = await expandEach("WhichMangaDate", "Chapter ", [
    ...texts.keys(),
  ]);
  const rows = [];
  for (const [number, text] of texts) {
    const box = infobox(text, "Chapter Box");
    if (!box) continue;
    const en = clean(box.title) || clean(box.ename);
    const release_date = parseDate(dates.get(number));
    if (isTba(en) || !released(release_date)) continue;
    rows.push({
      number,
      name: localized(en, clean(box.jname), clean(box.rname)),
      release_date,
    });
  }
  return rows;
}

async function volumes() {
  const texts = await numberedPages("Volume");
  const dates = await expandEach("WhichVolumeDate", "", [...texts.keys()]);
  const rows = [];
  for (const [number, text] of texts) {
    const box = infobox(text, "Volume Box");
    if (!box || /\{\{Unreleased\}\}/i.test(text)) continue;
    const en = clean(box.title) || clean(box.ename);
    const release_date = parseDate(dates.get(number));
    if (isTba(en) || !released(release_date)) continue;
    const range = clean(box.chapters).match(/(\d+)\s*[-–]\s*(\d+)/);
    rows.push({
      number,
      name: localized(en, clean(box.jname), clean(box.rname)),
      chapter_start: range ? Number(range[1]) : null,
      chapter_end: range ? Number(range[2]) : null,
      release_date,
    });
  }
  return rows;
}

async function episodes() {
  const texts = await numberedPages("Episode");
  const dates = await expandEach("WhichAnimeDate", "Episode ", [
    ...texts.keys(),
  ]);
  const rows = [];
  for (const [number, text] of texts) {
    const box = infobox(text, "Episode Box");
    if (!box) continue;
    const en =
      clean(box.Translation) || clean(box.crunchyTitle) || clean(box.English);
    const air_date = parseDate(dates.get(number));
    if (isTba(en) || !released(air_date)) continue;
    rows.push({
      number,
      name: localized(en, clean(box.Kanji), clean(box.Romaji)),
      air_date,
    });
  }
  return rows;
}

/** Theatrical films from Category:One Piece Movies, numbered by release date. */
async function movies() {
  const d = await wiki({
    action: "query",
    list: "categorymembers",
    cmtitle: "Category:One Piece Movies",
    cmnamespace: "0",
    cmlimit: "200",
  });
  const titles = d.query.categorymembers
    .map((m) => m.title)
    .filter((t) => t !== "One Piece Movies");
  const texts = await pages(titles);
  const films = [];
  for (const [title, text] of texts) {
    const box = infobox(text, "Movie Box");
    if (!box) continue;
    const release_date = parseDate(box.date);
    if (!released(release_date)) continue;
    films.push({
      name: localized(title, clean(box.jname), clean(box.rname)),
      release_date,
    });
  }
  films.sort((a, b) => a.release_date.localeCompare(b.release_date));
  return films.map((f, i) => ({ number: i + 1, ...f }));
}

/**
 * "264-290, 293-302 and 304-312, 46 episodes" → [[264, 290], [293, 302], [304, 312]].
 * An open range ("1126-") ends in null: the arc is still running.
 */
function parseRanges(value) {
  const text = clean(value?.replace(/&nbsp;/g, " "))
    .replace(/,\s*\d+\s+(chapters?|episodes?|volumes?)\s*$/i, "")
    .replace(/\band\b/g, ",");
  const out = [];
  for (const part of text.split(",")) {
    const m = part.trim().match(/^(\d+)\s*(?:[-–]\s*(\d+)?)?$/);
    if (!m) continue;
    const open = /[-–]\s*$/.test(part.trim());
    out.push([Number(m[1]), m[2] ? Number(m[2]) : open ? null : Number(m[1])]);
  }
  return out;
}

/** The `{{Nihongo|'''<title>'''|jp|romaji}}` naming this arc; pages hold others too. */
function arcNihongo(text, title) {
  for (let at = text.indexOf("{{Nihongo"); at >= 0; ) {
    const parts = templateParts(text, "Nihongo", at);
    if (parts && clean(parts[0]) === title) return parts;
    at = text.indexOf("{{Nihongo", at + 2);
  }
  return null;
}

const bounds = (ranges) => ({
  start: ranges.length ? ranges[0][0] : null,
  end: ranges.length ? ranges.at(-1)[1] : null,
});

/** Canon arcs (numbered in story order) and anime-only filler arcs. */
async function arcs() {
  const members = async (cat) =>
    (
      await wiki({
        action: "query",
        list: "categorymembers",
        cmtitle: cat,
        cmnamespace: "0",
        cmlimit: "200",
      })
    ).query.categorymembers.map((m) => m.title);
  const canon = (await members("Category:Story Arcs")).filter(
    (t) => t !== "Story Arcs",
  );
  const filler = await members("Category:Filler Arcs");
  const titles = [...canon, ...filler];
  const texts = await pages([...titles, "Story Arcs"]);

  // Story Arcs page: "===[[East Blue Saga]]===" heads its "====[[… Arc]]====".
  const sagaOf = new Map();
  let saga = null;
  for (const line of (texts.get("Story Arcs") ?? "").split("\n")) {
    const head = line.match(
      /^(={3,})\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*=+\s*$/,
    );
    if (!head) continue;
    if (head[1].length === 3) saga = head[2];
    else if (saga && !sagaOf.has(head[2])) sagaOf.set(head[2], saga);
  }

  const text = titles
    .flatMap((t) =>
      ["ch", "ep", "vol"].map((k) => `${t}@@${k}@@{{Range/auto|${t}|${k}}}`),
    )
    .join("\n");
  const d = await wiki({ action: "expandtemplates", prop: "wikitext", text });
  const ranges = new Map();
  for (const line of d.expandtemplates.wikitext.split("\n")) {
    const [t, k, v] = line.split("@@");
    if (v !== undefined) ranges.set(`${t}|${k}`, v);
  }

  const rows = titles.map((title) => {
    const nihongo = arcNihongo(texts.get(title) ?? "", title);
    const chapters = parseRanges(ranges.get(`${title}|ch`));
    const episodes = parseRanges(ranges.get(`${title}|ep`));
    const volumes = parseRanges(ranges.get(`${title}|vol`));
    const ch = bounds(chapters);
    const ep = bounds(episodes);
    const vol = bounds(volumes);
    const isFiller = filler.includes(title);
    return {
      slug: title
        .replace(/ Arc$/, "")
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      number: null,
      name: localized(
        title,
        nihongo ? clean(nihongo[1]) : null,
        nihongo ? clean(nihongo[2]) : null,
      ),
      type: isFiller ? "filler" : "canon",
      saga: isFiller ? null : (sagaOf.get(title) ?? null),
      chapter_start: ch.start,
      chapter_end: ch.end,
      volume_start: vol.start,
      volume_end: vol.end,
      episode_start: ep.start,
      episode_end: ep.end,
      // Used to link rows, not stored on the arc.
      _chapters: chapters,
      _episodes: episodes,
    };
  });
  // Canon story order = order of first chapter (matches the wiki's "Nth arc").
  rows
    .filter((r) => r.type === "canon")
    .sort((a, b) => a.chapter_start - b.chapter_start)
    .forEach((r, i) => {
      r.number = i + 1;
    });
  return rows.sort(
    (a, b) =>
      (a.episode_start ?? Infinity) - (b.episode_start ?? Infinity) ||
      (a.chapter_start ?? Infinity) - (b.chapter_start ?? Infinity),
  );
}

/**
 * Number runs per arc for one table, first arc winning where two overlap
 * (episode 4 is both Romance Dawn and Orange Town), plus null runs for the
 * gaps (standalone filler episodes), so a re-run also clears stale links.
 */
function linkRuns(rows, key) {
  const segments = rows
    .flatMap((r) =>
      r[key].map(([start, end]) => ({ start, end, slug: r.slug })),
    )
    .sort((a, b) => a.start - b.start);
  const runs = [];
  let next = 1;
  for (const seg of segments) {
    const start = Math.max(seg.start, next);
    if (seg.end !== null && seg.end < start) continue;
    if (start > next) runs.push({ start: next, end: start - 1, slug: null });
    runs.push({ start, end: seg.end, slug: seg.slug });
    if (seg.end === null) return runs;
    next = seg.end + 1;
  }
  runs.push({ start: next, end: null, slug: null });
  return runs;
}

async function rest(method, path, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      "content-type": "application/json",
      prefer: "return=minimal",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok)
    throw new Error(`${method} ${path} ${res.status}: ${await res.text()}`);
  return res;
}

async function linkArcs(rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/arcs?select=id,slug`, {
    headers: { apikey: SUPABASE_KEY },
  });
  const ids = new Map((await res.json()).map((a) => [a.slug, a.id]));
  for (const [table, key] of [
    ["chapters", "_chapters"],
    ["episodes", "_episodes"],
  ]) {
    for (const run of linkRuns(rows, key)) {
      const filter =
        `number=gte.${run.start}` +
        (run.end === null ? "" : `&number=lte.${run.end}`);
      await rest("PATCH", `${table}?${filter}`, {
        arc_id: run.slug ? ids.get(run.slug) : null,
      });
    }
  }
}

async function upsert(table, rows) {
  const conflict = table === "arcs" ? "slug" : "number";
  const stored = rows.map((row) =>
    Object.fromEntries(Object.entries(row).filter(([k]) => !k.startsWith("_"))),
  );
  for (let i = 0; i < stored.length; i += 500) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?on_conflict=${conflict}`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          "content-type": "application/json",
          prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(stored.slice(i, i + 500)),
      },
    );
    if (!res.ok) {
      throw new Error(`${table} upsert ${res.status}: ${await res.text()}`);
    }
  }
}

const FETCHERS = { chapters, volumes, episodes, movies, arcs };
const outFile = args.find((a) => a.startsWith("--out="))?.slice(6);
const all = {};

for (const resource of resources) {
  const rows = await FETCHERS[resource]();
  all[resource] = rows;
  const last = rows.at(-1);
  console.log(
    resource === "arcs"
      ? `arcs: ${rows.filter((r) => r.type === "canon").length} canon, ${rows.filter((r) => r.type === "filler").length} filler`
      : `${resource}: ${rows.length} released (latest #${last?.number}: ${last?.name.en})`,
  );
  if (!dryRun) {
    await upsert(resource, rows);
    if (resource === "arcs") await linkArcs(rows);
  }
}

if (outFile) {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(outFile, JSON.stringify(all, null, 2));
}

if (!dryRun && process.env.REVALIDATE_SECRET) {
  const base = process.env.API_BASE_URL ?? "https://www.onepieceapi.com";
  const url = new URL("/internal/revalidate", base);
  url.searchParams.set("tag", resources.join(","));
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` },
  });
  console.log("revalidate", res.status);
}
