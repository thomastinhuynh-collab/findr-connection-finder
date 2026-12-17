import { describe, expect, it } from "vitest";
import { normalizeSearchBrand } from "./searchBrand";

describe("requested search brand", () => {
  it("keeps a search without a brand optional", () => {
    expect(normalizeSearchBrand(undefined)).toBeNull();
    expect(normalizeSearchBrand(null)).toBeNull();
    expect(normalizeSearchBrand("")).toBeNull();
    expect(normalizeSearchBrand("   ")).toBeNull();
  });

  it("preserves the explicitly requested brand, trimming only outer whitespace", () => {
    expect(normalizeSearchBrand("  Levi’s Vintage  ")).toBe("Levi’s Vintage");
    expect(normalizeSearchBrand("Sans marque")).toBe("Sans marque");
  });
});