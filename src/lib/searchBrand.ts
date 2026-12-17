/** An absent brand means no preference; never infer it from a search title. */
export function normalizeSearchBrand(brand?: string | null): string | null {
  return brand?.trim() || null;
}