// Shared helpers for the scripts that sync data from the One Piece Wiki
// (onepiece.fandom.com api.php) into Supabase.

export const WIKI_API = "https://onepiece.fandom.com/api.php";
export const USER_AGENT =
  "one-piece-api-sync/1.0 (+https://www.onepieceapi.com)";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** POST to the wiki API (form-encoded, so long title lists fit), with retries. */
export async function wiki(params) {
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
export async function pages(titles) {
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

/** Splits on `sep` outside of `{{…}}` and `[[…]]`. */
export function splitTopLevel(text, sep) {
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
export function templateParts(text, name, from = 0) {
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
export function infobox(text, name) {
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
export function clean(value) {
  if (!value) return "";
  let s = value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[\s\S]*?<\/ref>/g, "");
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\{\{Ruby\|([^|{}]*)\|[^{}]*\}\}/gi, "$1")
      // {{W|Wikipedia link}} / {{W|link|label}} keep their text.
      .replace(/\{\{W\|(?:[^|{}]*\|)?([^|{}]*)\}\}/g, "$1")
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

export const MONTHS = [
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
export function parseDate(value) {
  const m = clean(value).match(
    /([A-Za-z]+) (\d{1,2})(?:st|nd|rd|th)?, (\d{4})/,
  );
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toLowerCase());
  if (month < 0) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

export function localized(en, jp, romaji) {
  return { en: en || null, jp: jp || null, romaji: romaji || null };
}

/** Supabase REST settings from the environment; exits when missing (unless a dry run). */
export function supabaseEnv(dryRun) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!dryRun && (!url || !key)) {
    console.error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env).");
    process.exit(1);
  }
  return { url, key };
}

/** PostgREST call with the secret key; throws with the response body on failure. */
export async function rest(env, method, path, body, prefer = "return=minimal") {
  const res = await fetch(`${env.url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: env.key,
      "content-type": "application/json",
      prefer,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`${method} ${path} ${res.status}: ${await res.text()}`);
  }
  return res;
}

/** Purge the API cache for some tags when REVALIDATE_SECRET is set. */
export async function revalidate(tags) {
  if (!process.env.REVALIDATE_SECRET) return;
  const base = process.env.API_BASE_URL ?? "https://www.onepieceapi.com";
  const url = new URL("/internal/revalidate", base);
  url.searchParams.set("tag", tags.join(","));
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.REVALIDATE_SECRET}` },
  });
  console.log("revalidate", res.status);
}
