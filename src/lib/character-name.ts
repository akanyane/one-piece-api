/**
 * Readable label from `characters.name` JSON (en → romaji → jp). The wiki's
 * "(Non-Canon)" disambiguator is dropped: the site marks those characters
 * on its own.
 */
export function displayCharacterName(name: unknown): string {
  if (!name || typeof name !== "object") return "Unknown";
  const o = name as Record<string, unknown>;
  const en =
    typeof o.en === "string" ? o.en.replace(/\s*\(Non-Canon\)\s*$/i, "") : "";
  const romaji = typeof o.romaji === "string" ? o.romaji : "";
  const jp = typeof o.jp === "string" ? o.jp : "";
  const s = en.trim() || romaji.trim() || jp.trim();
  return s || "Unknown";
}

/** Secondary line: Japanese if different from primary; else romaji only when there is no English name. */
export function subtitleCharacterName(
  name: unknown,
  primary: string,
): string | undefined {
  if (!name || typeof name !== "object") return undefined;
  const o = name as Record<string, unknown>;
  const en = typeof o.en === "string" ? o.en : "";
  const jp = typeof o.jp === "string" ? o.jp : "";
  const romaji = typeof o.romaji === "string" ? o.romaji : "";
  if (jp && jp !== primary) return jp;
  if (romaji && romaji !== primary && !en) return romaji;
  return undefined;
}

/** Readable label from `devil_fruits.name`/`model` JSON (romaji → en → jp) — the romanized name leads for fruits. */
export function displayFruitName(name: unknown): string {
  if (!name || typeof name !== "object") return "Unknown";
  const o = name as Record<string, unknown>;
  const en = typeof o.en === "string" ? o.en : "";
  const romaji = typeof o.romaji === "string" ? o.romaji : "";
  const jp = typeof o.jp === "string" ? o.jp : "";
  const s = romaji.trim() || en.trim() || jp.trim();
  return s || "Unknown";
}

/** Secondary line for a fruit name: the English translation, else Japanese, when different from the primary. */
export function subtitleFruitName(
  name: unknown,
  primary: string,
): string | undefined {
  if (!name || typeof name !== "object") return undefined;
  const o = name as Record<string, unknown>;
  const en = typeof o.en === "string" ? o.en : "";
  const jp = typeof o.jp === "string" ? o.jp : "";
  if (en && en !== primary) return en;
  if (jp && jp !== primary) return jp;
  return undefined;
}

/** True when a fruit uses the shared stand-in art (its real appearance is unknown). */
export function isGenericFruitArt(
  imageUrl: string | null | undefined,
): boolean {
  return /\/devil-fruits\/fruit\/generic(-[a-z]+)?\.webp$/.test(imageUrl ?? "");
}
