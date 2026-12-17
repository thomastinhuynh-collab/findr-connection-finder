import { describe, it, expect } from "vitest";
import { isProposalPriceInRange, proposalPriceRange, proposalPriceRangeLabel } from "./proposalPriceRange";

describe("fourchette de prix d'une proposition", () => {
  it("20 % sous le budget bas et 20 % au-dessus du budget haut", () => {
    expect(proposalPriceRange(500, 1000)).toEqual({ min: 400, max: 1200 });
    expect(proposalPriceRange(5, 12)).toEqual({ min: 4, max: 14.4 });
  });
  it("accepte les bornes, refuse au-delà", () => {
    expect(isProposalPriceInRange(400, 500, 1000)).toBe(true);
    expect(isProposalPriceInRange(1200, 500, 1000)).toBe(true);
    expect(isProposalPriceInRange(750, 500, 1000)).toBe(true);
    expect(isProposalPriceInRange(399.99, 500, 1000)).toBe(false);
    expect(isProposalPriceInRange(1200.01, 500, 1000)).toBe(false);
    expect(isProposalPriceInRange(14.4, 5, 12)).toBe(true);
    expect(isProposalPriceInRange(14.41, 5, 12)).toBe(false);
  });
  it("un côté sans budget n'est pas limité", () => {
    expect(isProposalPriceInRange(5000, 100, null)).toBe(true);
    expect(isProposalPriceInRange(79, 100, null)).toBe(false);
    expect(isProposalPriceInRange(1, null, 100)).toBe(true);
    expect(isProposalPriceInRange(121, null, 100)).toBe(false);
    expect(proposalPriceRangeLabel(null, null, String)).toBeNull();
    expect(proposalPriceRangeLabel(500, 1000, String)).toEqual({ key: "priceRange", params: { min: "400", max: "1200" } });
  });
});
