import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { apiJson } from "@/lib/api-response";
import { HAKI_KINDS } from "@/lib/characters-catalog-url";
import { getHakiBySlug } from "@/lib/data";

/** `GET /api/haki/{slug}`: observation, armament or conquerors, with its users. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const kind = HAKI_KINDS.find((k) => k === slug.toLowerCase());
  if (!kind) {
    return NextResponse.json(
      { error: "Unknown haki: use observation, armament or conquerors" },
      { status: 404 },
    );
  }
  try {
    const data = await getHakiBySlug(kind);
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return apiJson(data);
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
