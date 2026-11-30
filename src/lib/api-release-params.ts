import type { ArcRef } from "@/lib/data";
import { isUuid } from "@/lib/uuid";

/** A canon arc number or a release number: positive integer, no sign or leading zeros. */
export const RELEASE_NUMBER = /^[1-9]\d{0,5}$/;

/**
 * `?arc=` on /api/chapters and /api/episodes: the arc's UUID (works for
 * filler arcs too) or a canon arc's number (`?arc=31` = Wano Country).
 */
export function parseArc(
  params: URLSearchParams,
): { arc?: ArcRef } | { error: string } {
  const raw = params.get("arc")?.trim().toLowerCase();
  if (!raw) return {};
  if (isUuid(raw)) return { arc: { id: raw } };
  if (RELEASE_NUMBER.test(raw)) return { arc: { number: Number(raw) } };
  return { error: "Invalid arc: expected a UUID or a canon arc number" };
}

/** `?type=` on /api/arcs: `canon` or `filler`, case-insensitive. */
export function parseArcType(
  params: URLSearchParams,
): { type?: "canon" | "filler" } | { error: string } {
  const raw = params.get("type")?.trim().toLowerCase();
  if (!raw) return {};
  if (raw === "canon" || raw === "filler") return { type: raw };
  return { error: "Invalid type: use canon or filler" };
}
