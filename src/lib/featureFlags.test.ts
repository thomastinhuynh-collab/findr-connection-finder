import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SHOW_SEARCH_DEADLINE } from "./featureFlags";

const src = (p: string) => readFileSync(`src/${p}`, "utf8");

describe("SHOW_SEARCH_DEADLINE", () => {
  it("est désactivé pour la version actuelle", () => {
    expect(SHOW_SEARCH_DEADLINE).toBe(false);
  });

  it("conditionne chaque affichage du délai souhaité", () => {
    expect(src("pages/Index.tsx")).toContain("{SHOW_SEARCH_DEADLINE && <ExpiringSoon />}");
    for (const p of ["pages/PostSearch.tsx", "pages/EditSearch.tsx"]) {
      expect(src(p)).toMatch(/\{SHOW_SEARCH_DEADLINE && \(\s*<div className="space-y-2">\s*<Label>\{t\("postSearch\.deadline"\)\}/);
      expect(src(p)).toMatch(/\.\.\.\(SHOW_SEARCH_DEADLINE \? \{ urgency:/);
    }
    for (const p of ["components/PremiumSearches.tsx", "components/FeaturedSearches.tsx"]) {
      expect(src(p)).toContain("{SHOW_SEARCH_DEADLINE && search.urgency");
    }
    expect(src("components/ActiveRequests.tsx")).toContain("{SHOW_SEARCH_DEADLINE && deadlineBadge");
    expect(src("pages/SearchDetail.tsx")).toContain("{SHOW_SEARCH_DEADLINE && deadlineBadge");
    const searches = src("pages/Searches.tsx");
    expect(searches).toContain("{SHOW_SEARCH_DEADLINE && (\n              <Popover>");
    expect(searches).toContain('show: SHOW_SEARCH_DEADLINE }');
    expect(searches).toContain("!SHOW_SEARCH_DEADLINE || !s.deadline");
    expect(searches).toContain("SHOW_SEARCH_DEADLINE && s.deadline");
  });
});
