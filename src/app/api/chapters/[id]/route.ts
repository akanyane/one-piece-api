import { releaseDetailResponse } from "@/lib/api-detail";
import { getRelease } from "@/lib/data";

/** `{id}` is the UUID or the release number. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return releaseDetailResponse(id, (key) => getRelease("chapters", key));
}
