import { describe, expect, it } from "vitest";
import { formatBudgetLabel } from "./formatBudget";

describe("budget des cartes de recherche", () => {
  it("affiche une fourchette avec tiret demi-cadratin et espace fine avant €", () => {
    expect(formatBudgetLabel(50, 100, "Non défini")).toBe("50\u2013100\u202F€");
    expect(formatBudgetLabel(3000, 3500, "Non défini")).toBe("3\u202F000\u20133\u202F500\u202F€");
  });

  it("affiche une seule borne", () => {
    expect(formatBudgetLabel(null, 100, "Non défini")).toBe("< 100\u202F€");
    expect(formatBudgetLabel(50, null, "Non défini")).toBe("> 50\u202F€");
  });

  it("affiche le texte fourni sans budget", () => {
    expect(formatBudgetLabel(null, null, "Non défini")).toBe("Non défini");
  });
});
