import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { parsePagination, parseSearch } from "@/lib/api-params";
import { parseArc } from "@/lib/api-release-params";
import { apiPage } from "@/lib/api-response";
import { getReleases } from "@/lib/data";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url.searchParams);
  const q = parseSearch(url.searchParams);
  const arc = parseArc(url.searchParams);
  if ("error" in arc) {
    return NextResponse.json({ error: arc.error }, { status: 400 });
  }

  try {
    const { data, count } = await getReleases("chapters", {
      page,
      limit,
      offset,
      q,
      ...arc,
    });
    return apiPage(request, data, { page, limit, offset, total: count });
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
