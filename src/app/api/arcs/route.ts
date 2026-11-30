import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { parsePagination, parseSearch } from "@/lib/api-params";
import { parseArcType } from "@/lib/api-release-params";
import { apiPage } from "@/lib/api-response";
import { getReleases } from "@/lib/data";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url.searchParams);
  const q = parseSearch(url.searchParams);
  const type = parseArcType(url.searchParams);
  if ("error" in type) {
    return NextResponse.json({ error: type.error }, { status: 400 });
  }

  try {
    const { data, count } = await getReleases("arcs", {
      page,
      limit,
      offset,
      q,
      ...type,
    });
    return apiPage(request, data, { page, limit, offset, total: count });
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
