// Fourchette de prix d'une proposition : 20 % sous le budget bas, 20 % au-dessus du budget haut.
// La même règle est appliquée côté serveur par le déclencheur guard_proposal_price_range.
export const PROPOSAL_PRICE_TOLERANCE_PERCENT = 20;

type Bound = number | null | undefined;
const toCents = (n: number) => Math.round(n * 100);

/** Bornes acceptées en euros ; null quand le budget ne fixe pas ce côté. */
export function proposalPriceRange(budgetMin: Bound, budgetMax: Bound): { min: number | null; max: number | null } {
  return {
    min: budgetMin == null ? null : Math.round(budgetMin * (100 - PROPOSAL_PRICE_TOLERANCE_PERCENT)) / 100,
    max: budgetMax == null ? null : Math.round(budgetMax * (100 + PROPOSAL_PRICE_TOLERANCE_PERCENT)) / 100,
  };
}

export function isProposalPriceInRange(price: number, budgetMin: Bound, budgetMax: Bound): boolean {
  if (Number.isNaN(price)) return false;
  const { min, max } = proposalPriceRange(budgetMin, budgetMax);
  if (min != null && toCents(price) < toCents(min)) return false;
  if (max != null && toCents(price) > toCents(max)) return false;
  return true;
}

/** Texte de la fourchette (clé i18n sous proposalForm), ou null sans budget. */
export function proposalPriceRangeLabel(budgetMin: Bound, budgetMax: Bound, format: (n: number) => string):
  { key: "priceRange" | "priceRangeMin" | "priceRangeMax"; params: Record<string, string> } | null {
  const { min, max } = proposalPriceRange(budgetMin, budgetMax);
  if (min != null && max != null) return { key: "priceRange", params: { min: format(min), max: format(max) } };
  if (min != null) return { key: "priceRangeMin", params: { min: format(min) } };
  if (max != null) return { key: "priceRangeMax", params: { max: format(max) } };
  return null;
}
