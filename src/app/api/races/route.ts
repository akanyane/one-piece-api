import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { parsePagination, parseSearch } from "@/lib/api-params";
import { apiPage } from "@/lib/api-response";
import { getRaces } from "@/lib/data";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url.searchParams);
  const q = parseSearch(url.searchParams);
  const rawKind = url.searchParams.get("kind")?.trim().toLowerCase();
  if (rawKind && rawKind !== "natural" && rawKind !== "artificial") {
    return NextResponse.json(
      { error: "Invalid kind: use natural or artificial" },
      { status: 400 },
    );
  }
  const kind = rawKind ? (rawKind as "natural" | "artificial") : undefined;

  try {
    const { data, count } = await getRaces({ page, limit, offset, q, kind });
    return apiPage(request, data, { page, limit, offset, total: count });
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
