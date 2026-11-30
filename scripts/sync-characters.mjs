// Fill in character data from the One Piece Wiki that the original import
// missed or didn't have.
//
// Usage: pnpm sync:characters [--dry-run] [haki,debuts,races]
//
// - haki: who can use Observation, Armament and Conqueror's Haki, from the
//   wiki's "<Kind> Haki Users" categories. Each kind's links are replaced.
// - debuts: sets extra_data.first_appearance ("Chapter 1; Episode 4") from
//   the Char Box `first` field, only for characters that don't have it yet.
//   The first_chapter / first_episode columns are generated from it.
// - races: every canon {{Race Box}} article as a race (upserted on slug),
//   and its members from the race's category (see RACE_CATEGORIES).
//
// Wiki titles are matched to character names exactly, through redirects,
// then loosely ("Kaidou" = "Kaido"); unmatched titles are listed and skipped.

import {
  clean,
  infobox,
  rest,
  revalidate,
  sleep,
  supabaseEnv,
  wiki,
} from "./lib/wiki.mjs";

const ALL = ["haki", "debuts", "races"];
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const only = args.find((a) => !a.startsWith("--"));
const parts = only ? only.split(",").map((s) => s.trim()) : ALL;
const unknown = parts.filter((p) => !ALL.includes(p));
if (unknown.length > 0) {
  console.error(`Unknown part(s): ${unknown.join(", ")}`);
  process.exit(1);
}
const env = supabaseEnv(false);

/** Category per haki slug (the wiki's name for Conqueror's is "Supreme King"). */
const HAKI_CATEGORIES = {
  observation: "Category:Observation Haki Users",
  armament: "Category:Armament Haki Users",
  conquerors: "Category:Supreme King Haki Users",
};

async function categoryMembers(cat) {
  const out = [];
  let cont = {};
  for (;;) {
    const d = await wiki({
      action: "query",
      list: "categorymembers",
      cmtitle: cat,
      cmnamespace: "0",
      cmlimit: "500",
      ...cont,
    });
    out.push(...d.query.categorymembers.map((m) => m.title));
    if (!d.continue) return out;
    cont = d.continue;
  }
}

/** Canonical title for each title, following wiki redirects. */
async function resolveRedirects(titles) {
  const out = new Map(titles.map((t) => [t, t]));
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const d = await wiki({
      action: "query",
      redirects: "1",
      titles: batch.join("|"),
    });
    const normalized = new Map(
      (d.query.normalized ?? []).map((n) => [n.from, n.to]),
    );
    const redirects = new Map(
      (d.query.redirects ?? []).map((r) => [r.from, r.to]),
    );
    for (const t of batch) {
      const n = normalized.get(t) ?? t;
      out.set(t, redirects.get(n) ?? n);
    }
    await sleep(300);
  }
  return out;
}

const looseKey = (name) =>
  `~${name
    .toLowerCase()
    .replace(/^saint\s+/, "")
    .replace(/ou/g, "o")
    .replace(/[^a-z0-9]/g, "")}`;

async function characters() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await rest(
      env,
      "GET",
      `characters?select=id,name,extra_data&order=id&offset=${from}&limit=1000`,
      undefined,
      "count=none",
    );
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const byName = new Map();
  const loose = new Map();
  for (const r of rows) {
    const en = r.name?.en;
    if (!en) continue;
    byName.set(en.toLowerCase(), r);
    const key = looseKey(en);
    loose.set(key, loose.has(key) && loose.get(key) !== r ? null : r);
  }
  return {
    rows,
    find(title, canonical) {
      return (
        byName.get(title.toLowerCase()) ??
        byName.get(canonical.toLowerCase()) ??
        loose.get(looseKey(canonical)) ??
        null
      );
    },
  };
}

async function syncHaki(chars) {
  const members = {};
  for (const [slug, cat] of Object.entries(HAKI_CATEGORIES)) {
    members[slug] = await categoryMembers(cat);
  }
  const titles = [...new Set(Object.values(members).flat())];
  const canonical = await resolveRedirects(titles);
  const unmatched = new Set();
  const links = {};
  for (const [slug, list] of Object.entries(members)) {
    const ids = new Set();
    for (const t of list) {
      const row = chars.find(t, canonical.get(t) ?? t);
      if (row) ids.add(row.id);
      else unmatched.add(canonical.get(t) ?? t);
    }
    links[slug] = [...ids];
  }
  console.log(
    `haki: ${Object.entries(links)
      .map(([k, v]) => `${v.length} ${k}`)
      .join(", ")}`,
  );
  if (unmatched.size > 0) {
    console.log(
      `  not in characters (${unmatched.size}): ${[...unmatched].sort().join(", ")}`,
    );
  }
  if (dryRun) return;
  for (const [slug, ids] of Object.entries(links)) {
    await rest(env, "DELETE", `character_haki?haki=eq.${slug}`);
    for (let i = 0; i < ids.length; i += 500) {
      await rest(
        env,
        "POST",
        "character_haki",
        ids
          .slice(i, i + 500)
          .map((character_id) => ({ character_id, haki: slug })),
      );
    }
  }
}

/** Character categories per race, where the wiki's names differ from the race's. */
const RACE_CATEGORIES = {
  Humans: ["Humans"],
  "Fish-Men": ["Fish-Men", "Fish-Man Hybrids"],
  Merfolk: ["Merfolk", "Merfolk Hybrids"],
  Giants: ["Giants", "Part-Ancient Giants"],
  "Longarm Tribe": ["Longarms"],
  "Longleg Tribe": ["Longlegs"],
  "Sky Island Residents": ["Skypieans", "Birkans"],
  Okama: ["Okama", "Newkama"],
  Zombies: ["Zombies", "General Zombies", "Wild Zombies"],
  Kuja: ["Kuja", "Gorgon Sisters"],
};

/** Articles that embed the box but aren't one race. */
const NOT_A_RACE = new Set(["Race"]);

const raceSlug = (title) =>
  title
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const firstNumber = (raw, label) => {
  const m = (raw ?? "").match(new RegExp(`${label} (\\d+)`));
  return m ? Number(m[1]) : null;
};

async function syncRaces(chars) {
  const titles = [];
  let cont = {};
  for (;;) {
    const d = await wiki({
      action: "query",
      list: "embeddedin",
      eititle: "Template:Race Box",
      einamespace: "0",
      eilimit: "500",
      ...cont,
    });
    titles.push(...d.query.embeddedin.map((p) => p.title));
    if (!d.continue) break;
    cont = d.continue;
  }
  const d = await wiki({
    action: "query",
    prop: "revisions|categories",
    rvprop: "content",
    rvslots: "main",
    cllimit: "max",
    titles: titles.filter((t) => !NOT_A_RACE.has(t)).join("|"),
  });
  const races = [];
  for (const p of d.query.pages) {
    const categories = (p.categories ?? []).map((c) =>
      c.title.replace(/^Category:/, ""),
    );
    if (categories.some((c) => /^Non-Canon/.test(c))) continue;
    const text = p.revisions[0].slots.main.content;
    const box = infobox(text, "Race Box");
    if (!box) continue;
    races.push({
      slug: raceSlug(p.title),
      name: {
        en: p.title,
        jp: clean(box.jname) || null,
        romaji: clean(box.rname) || null,
      },
      kind: categories.includes("Artificial Races") ? "artificial" : "natural",
      homeland: clean(box.homeland) || null,
      features:
        clean((box.features ?? "").replace(/<br\s*\/?>/gi, "; "))
          .replace(/(\s*;)+\s*/g, "; ")
          .replace(/^; |; $/g, "") || null,
      first_chapter: firstNumber(box.first, "Chapter"),
      first_episode: firstNumber(box.first, "Episode"),
      _categories: RACE_CATEGORIES[p.title] ?? [p.title],
    });
  }
  races.sort((a, b) => a.slug.localeCompare(b.slug));

  // Members: every listed category that exists; missing ones count as empty.
  const unmatched = new Set();
  for (const race of races) {
    const titlesInRace = new Set();
    for (const cat of race._categories) {
      for (const t of await categoryMembers(`Category:${cat}`)) {
        titlesInRace.add(t);
      }
    }
    const members = [...titlesInRace];
    const canonical = await resolveRedirects(members);
    const ids = new Set();
    for (const t of members) {
      const row = chars.find(t, canonical.get(t) ?? t);
      if (row) ids.add(row.id);
      else unmatched.add(t);
    }
    race._members = [...ids];
  }
  console.log(
    `races: ${races.length} (${races.filter((r) => r.kind === "artificial").length} artificial), ${races.reduce((n, r) => n + r._members.length, 0)} character links`,
  );
  for (const r of races) {
    console.log(`  ${r.slug}: ${r._members.length}`);
  }
  console.log(`  wiki members not in characters: ${unmatched.size}`);
  if (dryRun) return;

  await rest(
    env,
    "POST",
    "races?on_conflict=slug",
    races.map(({ _categories, _members, ...row }) => row),
    "resolution=merge-duplicates,return=minimal",
  );
  for (const race of races) {
    await rest(env, "DELETE", `character_races?race=eq.${race.slug}`);
    for (let i = 0; i < race._members.length; i += 500) {
      await rest(
        env,
        "POST",
        "character_races",
        race._members
          .slice(i, i + 500)
          .map((character_id) => ({ character_id, race: race.slug })),
      );
    }
  }
}

/** "[[Chapter 1]]; [[Episode 4]]{{Qref…}}" → "Chapter 1; Episode 4". */
function debutText(raw) {
  return clean(raw)
    .replace(/\s*;\s*/g, "; ")
    .replace(/\s+,/g, ",")
    .trim();
}

async function syncDebuts(chars) {
  const missing = chars.rows.filter(
    (r) => r.name?.en && !r.extra_data?.first_appearance,
  );
  // Big characters keep their Char Box in "Template:<Name> Tabs Top", under
  // the wiki's canonical title ("Kaido" redirects to "Kaidou").
  const canonical = await resolveRedirects(missing.map((r) => r.name.en));
  const titles = [
    ...new Set(
      missing.flatMap((r) => {
        const c = canonical.get(r.name.en) ?? r.name.en;
        return [
          r.name.en,
          `Template:${r.name.en} Tabs Top`,
          `Template:${c} Tabs Top`,
        ];
      }),
    ),
  ];
  const texts = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const d = await wiki({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      titles: titles.slice(i, i + 50).join("|"),
    });
    const back = new Map();
    for (const r of d.query.redirects ?? []) back.set(r.to, r.from);
    for (const p of d.query.pages) {
      if (p.missing) continue;
      texts.set(
        back.get(p.title) ?? p.title,
        p.revisions[0].slots.main.content,
      );
    }
    await sleep(300);
  }
  const updates = [];
  for (const r of missing) {
    const c = canonical.get(r.name.en) ?? r.name.en;
    const text =
      [
        texts.get(`Template:${r.name.en} Tabs Top`),
        texts.get(`Template:${c} Tabs Top`),
        texts.get(r.name.en),
      ].find((t) => t && infobox(t, "Char Box")?.first) ?? null;
    const first = text ? debutText(infobox(text, "Char Box").first) : "";
    if (first) updates.push({ row: r, first });
  }
  console.log(
    `debuts: ${updates.length} of ${missing.length} characters without one found on the wiki`,
  );
  for (const { row, first } of updates.slice(0, 8)) {
    console.log(`  ${row.name.en}: ${first}`);
  }
  if (dryRun) return;
  for (const { row, first } of updates) {
    await rest(env, "PATCH", `characters?id=eq.${row.id}`, {
      extra_data: { ...(row.extra_data ?? {}), first_appearance: first },
    });
  }
}

const chars = await characters();
if (parts.includes("haki")) await syncHaki(chars);
if (parts.includes("debuts")) await syncDebuts(chars);
if (parts.includes("races")) await syncRaces(chars);
if (!dryRun) {
  await revalidate(
    parts.includes("races") ? ["characters", "races"] : ["characters"],
  );
}
