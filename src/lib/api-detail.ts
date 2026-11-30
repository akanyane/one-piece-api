import type { PostgrestError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/api-error";
import { RELEASE_NUMBER } from "@/lib/api-release-params";
import { apiJson } from "@/lib/api-response";
import { isUuid } from "@/lib/uuid";

/**
 * Shared body of the `GET /api/{resource}/{id}` handlers: 400 for a malformed
 * id (checked here, so it never reaches Postgres), 404 when missing, else the row.
 */
export async function detailResponse<T>(
  id: string,
  fetchById: (id: string) => Promise<T | null>,
): Promise<NextResponse> {
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  return found(() => fetchById(id));
}

/**
 * `GET /api/{chapters|volumes|episodes|movies|arcs}/{id}`: the path segment is the
 * row's UUID or its release number (`/api/chapters/1000`).
 */
export async function releaseDetailResponse<T>(
  id: string,
  fetch: (key: { id: string } | { number: number }) => Promise<T | null>,
): Promise<NextResponse> {
  if (isUuid(id)) return found(() => fetch({ id }));
  if (RELEASE_NUMBER.test(id))
    return found(() => fetch({ number: Number(id) }));
  return NextResponse.json({ error: "Invalid id" }, { status: 400 });
}

async function found<T>(load: () => Promise<T | null>): Promise<NextResponse> {
  try {
    const data = await load();
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return apiJson(data);
  } catch (error) {
    return errorResponse(error as PostgrestError);
  }
}
