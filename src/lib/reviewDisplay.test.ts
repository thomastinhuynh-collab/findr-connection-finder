import { describe, expect, it } from "vitest";
import { averageShipDays, formatFacts, publicationDeadline, starDistribution } from "./reviewDisplay";

describe("règles d'affichage des avis", () => {
  it("les faits affichés sont ceux de la personne notée", () => {
    const facts = { ship_days: 0, on_time: true, label_days: 1, receipt_days: 3 };
    expect(formatFacts(facts, "findr")).toEqual([{ key: "shippedSameDay" }, { key: "onTime" }]);
    expect(formatFacts(facts, "buyr")).toEqual([{ key: "label", days: 1 }, { key: "receipt", days: 3 }]);
    expect(formatFacts(facts, null)).toEqual([]);
  });

  it("délai moyen d'expédition : avis reçus en tant que findr, ceux qui le mesurent", () => {
    expect(averageShipDays([
      { recipient_role: "findr", facts: { ship_days: 1 } },
      { recipient_role: "findr", facts: { ship_days: 2 } },
      { recipient_role: "findr", facts: {} },
      { recipient_role: "buyr", facts: { ship_days: 30 } },
    ])).toBe(1.5);
    expect(averageShipDays([{ recipient_role: "findr", facts: null }])).toBeNull();
  });

  it("répartition de 5 à 1 étoile, publication 72 h après l'ouverture", () => {
    expect(starDistribution([{ rating: 5 }, { rating: 5 }, { rating: 2 }]).map((r) => r.count)).toEqual([2, 0, 0, 1, 0]);
    expect(publicationDeadline("2026-12-20T12:00:00Z").toISOString()).toBe("2026-12-23T12:00:00.000Z");
  });
});
