import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { apiJson } from "@/lib/api-response";
import { RACE_SLUG } from "@/lib/characters-catalog-url";
import { getRace } from "@/lib/data";
import { isUuid } from "@/lib/uuid";

/** `GET /api/races/{id}`: the UUID or the slug (`/api/races/fish-men`). */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const raw = id.toLowerCase();
  const key = isUuid(raw)
    ? { id: raw }
    : RACE_SLUG.test(raw)
      ? { slug: raw }
      : null;
  if (!key) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  try {
    const data = await getRace(key);
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return apiJson(data);
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
