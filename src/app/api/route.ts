import { apiJson } from "@/lib/api-response";
import { SITE_URL } from "@/lib/site";

export async function GET() {
  return apiJson({
    characters: `${SITE_URL}/api/characters`,
    devilFruits: `${SITE_URL}/api/devil-fruits`,
    bounties: `${SITE_URL}/api/bounties`,
    ships: `${SITE_URL}/api/ships`,
    islands: `${SITE_URL}/api/islands`,
    affiliations: `${SITE_URL}/api/affiliations`,
    chapters: `${SITE_URL}/api/chapters`,
    volumes: `${SITE_URL}/api/volumes`,
    episodes: `${SITE_URL}/api/episodes`,
    movies: `${SITE_URL}/api/movies`,
    arcs: `${SITE_URL}/api/arcs`,
    weapons: `${SITE_URL}/api/weapons`,
    haki: `${SITE_URL}/api/haki`,
    races: `${SITE_URL}/api/races`,
    openapi: `${SITE_URL}/openapi.json`,
    documentation: `${SITE_URL}/documentation`,
  });
}
