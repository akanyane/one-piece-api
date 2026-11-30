import {
  WEAPON_CATEGORIES,
  WEAPON_GRADES,
  type WeaponCategory,
  type WeaponGrade,
} from "@/lib/data";

export type WeaponFilters = { category?: WeaponCategory; grade?: WeaponGrade };

/**
 * `?category=` and `?grade=` on /api/weapons. Grades take the full name
 * ("Supreme Grade") or its first word ("supreme"), any case, with spaces,
 * dashes or underscores; `grade` alone is the lowest grade.
 */
export function parseWeaponFilters(
  params: URLSearchParams,
): { filters: WeaponFilters } | { error: string } {
  const filters: WeaponFilters = {};

  const category = params.get("category")?.trim().toLowerCase();
  if (category) {
    const match = WEAPON_CATEGORIES.find((c) => c === category);
    if (!match) {
      return {
        error: `Invalid category: use ${WEAPON_CATEGORIES.join(", ")}`,
      };
    }
    filters.category = match;
  }

  const grade = params
    .get("grade")
    ?.trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
  if (grade) {
    const match = WEAPON_GRADES.find((g) => {
      const full = g.toLowerCase();
      return grade === full || `${grade} grade` === full;
    });
    if (!match) {
      return { error: "Invalid grade: use supreme, great, skillful or grade" };
    }
    filters.grade = match;
  }

  return { filters };
}
