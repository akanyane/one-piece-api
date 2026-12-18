import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { parsePagination, parseSearch } from "@/lib/api-params";
import { apiPage } from "@/lib/api-response";
import { parseIsActive } from "@/lib/bounties-catalog-url";
import { parseCanonParam } from "@/lib/characters-catalog-url";
import { getBounties } from "@/lib/data";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const { page, limit, offset } = parsePagination(url.searchParams);
  const q = parseSearch(url.searchParams);

  const canon = parseCanonParam(url.searchParams);
  if (typeof canon === "object") {
    return NextResponse.json(canon, { status: 400 });
  }

  const isActive = parseIsActive(url.searchParams.get("isActive"));

  const sortParam = url.searchParams.get("sort");
  const sort =
    sortParam === "high" || sortParam === "low" ? sortParam : "newest";

  try {
    const { data, count } = await getBounties({
      page,
      limit,
      offset,
      isActive,
      sort,
      q,
      canon,
    });
    return apiPage(request, data, { page, limit, offset, total: count });
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
