// Sync weapons and who wields them from the One Piece Wiki into Supabase.
//
// Usage: pnpm sync:weapons [--dry-run] [--out=weapons.json]
//
// Source: every article that uses {{Weapon Box}}, minus non-canon ones and
// generic articles. Weapons are upserted on `slug` (from the wiki title).
// Owners come from the infobox `owner` chain ("Ryuma → Zoro"): the last link
// is the current owner, earlier ones are former owners. Links that aren't a
// character in the database (e.g. "Wano Country") are reported and skipped.
// Each weapon's owner links are replaced on every run.

import {
  clean,
  infobox,
  localized,
  rest,
  revalidate,
  sleep,
  supabaseEnv,
  wiki,
} from "./lib/wiki.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outFile = args.find((a) => a.startsWith("--out="))?.slice(6);
const env = supabaseEnv(dryRun);

/** Articles that embed the box but describe a family of items, not one weapon. */
const EXCLUDED = new Set([
  "Dials",
  "Ancient Weapons",
  "Explosive",
  "Firearm",
  "Laser",
]);

/**
 * Upgrade subpages ("Art of Weather/Sorcery Clima-Tact/Zeus") repeat their
 * parent's name; one level ("Art of Weather/Clima-Tact") is the weapon itself.
 */
const isUpgradeSubpage = (title) => title.split("/").length > 2;

/** Every article (main namespace) that transcludes Template:Weapon Box. */
async function weaponTitles() {
  const out = [];
  let cont = {};
  for (;;) {
    const d = await wiki({
      action: "query",
      list: "embeddedin",
      eititle: "Template:Weapon Box",
      einamespace: "0",
      eilimit: "500",
      ...cont,
    });
    out.push(...d.query.embeddedin.map((p) => p.title));
    if (!d.continue) return out;
    cont = d.continue;
  }
}

/** Wikitext and category names for each title, 50 per request. */
async function pagesWithCategories(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const d = await wiki({
      action: "query",
      prop: "revisions|categories",
      rvprop: "content",
      rvslots: "main",
      cllimit: "max",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const p of d.query.pages) {
      if (p.missing) continue;
      out.set(p.title, {
        text: p.revisions[0].slots.main.content,
        categories: (p.categories ?? []).map((c) =>
          c.title.replace(/^Category:/, ""),
        ),
      });
    }
    await sleep(300);
  }
  return out;
}

/** Canonical title for each title, following wiki redirects. */
async function resolveRedirects(titles) {
  const out = new Map(titles.map((t) => [t, t]));
  for (let i = 0; i < titles.length; i += 50) {
    const d = await wiki({
      action: "query",
      redirects: "1",
      titles: titles.slice(i, i + 50).join("|"),
    });
    const normalized = new Map(
      (d.query.normalized ?? []).map((n) => [n.from, n.to]),
    );
    const redirects = new Map(
      (d.query.redirects ?? []).map((r) => [r.from, r.to]),
    );
    for (const t of titles.slice(i, i + 50)) {
      const n = normalized.get(t) ?? t;
      out.set(t, redirects.get(n) ?? n);
    }
    await sleep(300);
  }
  return out;
}

const BLADE_CATEGORIES =
  /^(Swords|Blades|Famous Blades|Cursed Swords|Ranked Blades|.* Grade Blades)$/;
const POLEARM_CATEGORIES = /^Polearms$/;
const PROJECTILE_CATEGORIES =
  /^(Firearms|Pistols|Bazookas|Projectile Weapons|Ammo)$/;

/** blade | polearm | projectile | other, from wiki categories, else the type text. */
function weaponCategory(categories, type) {
  if (categories.some((c) => BLADE_CATEGORIES.test(c))) return "blade";
  if (categories.some((c) => POLEARM_CATEGORIES.test(c))) return "polearm";
  if (categories.some((c) => PROJECTILE_CATEGORIES.test(c)))
    return "projectile";
  if (
    /sword|katana|blade|saber|sabre|cutlass|nodachi|zanbato|rapier|kogatana|shikomizue|knife|dagger/i.test(
      type,
    )
  )
    return "blade";
  if (
    /spear|naginata|polearm|\bbō\b|\bbo\b|staff|trident|halberd|lance/i.test(
      type,
    )
  )
    return "polearm";
  if (
    /gun|flintlock|pistol|bazooka|cannon|slingshot|bullet|ammo|rifle|\bbow\b|arrow/i.test(
      type,
    )
  )
    return "projectile";
  return "other";
}

/** The four blade grades, best first; anything else is no grade. */
function weaponGrade(value) {
  const text = clean(value);
  if (/supreme grade/i.test(text)) return "Supreme Grade";
  if (/great grade/i.test(text)) return "Great Grade";
  if (/skillful grade/i.test(text)) return "Skillful Grade";
  if (/^grade$/i.test(text)) return "Grade";
  return null;
}

const firstNumber = (raw, label) => {
  const m = (raw ?? "").match(new RegExp(`${label} (\\d+)`));
  return m ? Number(m[1]) : null;
};

/**
 * Owner chain → [{ title, current }]. "→" separates owners over time and the
 * last step is current, unless that step is plain text ("→ Damaged",
 * "→ Destroyed/Lost"): then nobody holds it any more. Several links in one
 * step are co-owners; a link followed by "(former)" is a former owner. Refs
 * and templates are dropped first so their links aren't read as owners.
 */
function ownerSteps(raw) {
  const text = (raw ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[\s\S]*?<\/ref>/g, "")
    .replace(/\{\{[Qq]ref[\s\S]*?\}\}/g, "");
  const steps = text.split(/→|->|&rarr;/);
  const link = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]([^[]*)/g;
  return steps.flatMap((step, i) =>
    [...step.matchAll(link)].map((m) => ({
      title: m[1].trim(),
      current: i === steps.length - 1 && !/^\s*\(former/i.test(m[2]),
    })),
  );
}

/** Display name: the box's `name`, else the title without its path or "(…)". */
function weaponName(title, box, text) {
  const display = text.match(/\{\{DISPLAYTITLE:([^}]+)\}\}/)?.[1];
  return (
    clean(box.name) ||
    clean(display) ||
    title
      .replace(/^.*\//, "")
      .replace(/\s*\([^)]*\)$/, "")
      .trim()
  );
}

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function characterIdsByName() {
  if (!env.url) return new Map();
  const out = new Map();
  for (let from = 0; ; from += 1000) {
    const res = await rest(
      env,
      "GET",
      `characters?select=id,name&order=id&offset=${from}&limit=1000`,
      undefined,
      "count=none",
    );
    const rows = await res.json();
    for (const r of rows) {
      const en = r.name?.en;
      if (en) out.set(en.toLowerCase(), r.id);
    }
    if (rows.length < 1000) return withLooseKeys(out);
  }
}

/**
 * Fallback key for names spelled differently on the wiki and in the database:
 * "Kaidou" vs "Kaido", "Shepherd Sommers" vs "Saint Shepherd Sommers".
 */
const looseKey = (name) =>
  `~${name
    .toLowerCase()
    .replace(/^saint\s+/, "")
    .replace(/ou/g, "o")
    .replace(/[^a-z0-9]/g, "")}`;

/** Adds loose keys to the exact-name map, leaving out any that are ambiguous. */
function withLooseKeys(exact) {
  const loose = new Map();
  for (const [name, id] of exact) {
    const key = looseKey(name);
    loose.set(key, loose.has(key) && loose.get(key) !== id ? null : id);
  }
  for (const [key, id] of loose) if (id) exact.set(key, id);
  return exact;
}

const titles = (await weaponTitles()).filter(
  (t) => !EXCLUDED.has(t) && !isUpgradeSubpage(t),
);
const fetched = await pagesWithCategories(titles);

const weapons = [];
for (const [title, { text, categories }] of fetched) {
  if (categories.some((c) => /Non-Canon/i.test(c))) continue;
  const box = infobox(text, "Weapon Box");
  if (!box) continue;
  const type = clean(box.type).replace(/[;,]\s*$/, "") || null;
  weapons.push({
    slug: slugify(title.replace(/^.*\//, "")),
    name: localized(
      weaponName(title, box, text),
      clean(box.jname),
      clean(box.rname),
    ),
    category: weaponCategory(categories, type ?? ""),
    type,
    grade: weaponGrade(box.grade),
    meaning: clean(box.meaning) || null,
    first_chapter: firstNumber(box.first, "Chapter"),
    first_episode: firstNumber(box.first, "Episode"),
    _owners: ownerSteps(box.owner),
  });
}
weapons.sort((a, b) => a.slug.localeCompare(b.slug));

// Owner links → characters, through wiki redirects ("Kuina" → "Shimotsuki Kuina").
const ownerTitles = [
  ...new Set(weapons.flatMap((w) => w._owners.map((o) => o.title))),
];
const canonical = await resolveRedirects(ownerTitles);
const characters = await characterIdsByName();
const unmatched = new Set();
for (const w of weapons) {
  const links = new Map();
  for (const { title, current } of w._owners) {
    const resolved = canonical.get(title) ?? title;
    const id =
      characters.get(title.toLowerCase()) ??
      characters.get(resolved.toLowerCase()) ??
      characters.get(looseKey(resolved));
    if (!id) {
      unmatched.add(resolved);
      continue;
    }
    // A character listed twice (left and came back) keeps the latest status.
    links.set(id, current);
  }
  w._links = [...links].map(([character_id, is_active]) => ({
    character_id,
    is_active,
  }));
}

const byCategory = Object.groupBy(weapons, (w) => w.category);
console.log(
  `weapons: ${weapons.length} (${Object.entries(byCategory)
    .map(([k, v]) => `${v.length} ${k}`)
    .join(
      ", ",
    )}), ${weapons.filter((w) => w.grade).length} graded, ${weapons.reduce((n, w) => n + w._links.length, 0)} owner links`,
);
if (unmatched.size > 0) {
  console.log(
    `owners not in characters (${unmatched.size}): ${[...unmatched].sort().join(", ")}`,
  );
}

if (outFile) {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(outFile, JSON.stringify(weapons, null, 2));
}

if (!dryRun) {
  const stored = weapons.map(({ _owners, _links, ...row }) => row);
  const res = await rest(
    env,
    "POST",
    "weapons?on_conflict=slug&select=id,slug",
    stored,
    "resolution=merge-duplicates,return=representation",
  );
  const ids = new Map((await res.json()).map((w) => [w.slug, w.id]));
  for (const w of weapons) {
    const weaponId = ids.get(w.slug);
    await rest(env, "DELETE", `character_weapons?weapon_id=eq.${weaponId}`);
    if (w._links.length > 0) {
      await rest(
        env,
        "POST",
        "character_weapons",
        w._links.map((l) => ({ ...l, weapon_id: weaponId })),
      );
    }
  }
  await revalidate(["weapons", "characters"]);
}
