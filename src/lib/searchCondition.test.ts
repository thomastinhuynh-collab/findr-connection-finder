import { describe, expect, it } from "vitest";
import { getSearchCondition, stripConditionPrefix } from "./searchCondition";

describe("état souhaité d'une recherche", () => {
  it("lit la colonne en priorité", () => {
    expect(getSearchCondition({ condition: "good", description: "[État souhaité : Très bon état]" })).toBe("good");
  });

  it("lit l'ancien préfixe de la description quand la colonne est vide", () => {
    expect(getSearchCondition({ condition: null, description: "[État souhaité : Neuf / Jamais utilisé]\n\nBoîte d'origine" })).toBe("new");
    expect(getSearchCondition({ description: "[État souhaité : Très bon état]" })).toBe("very_good");
    expect(getSearchCondition({ description: "[État souhaité : Bon état]" })).toBe("good");
    expect(getSearchCondition({ description: "[État souhaité : Usures acceptées]" })).toBe("wear_accepted");
  });

  it("ne renvoie rien sans état connu", () => {
    expect(getSearchCondition({ condition: null, description: "Une veste en cuir" })).toBeNull();
    expect(getSearchCondition({ condition: "autre", description: null })).toBeNull();
  });

  it("retire le préfixe de la description affichée", () => {
    expect(stripConditionPrefix("[État souhaité : Bon état]\n\nBoîte d'origine")).toBe("Boîte d'origine");
    expect(stripConditionPrefix("[État souhaité : Bon état]")).toBeNull();
    expect(stripConditionPrefix("[Édition 1999] carte rare")).toBe("[Édition 1999] carte rare");
    expect(stripConditionPrefix("[Desired condition: Good condition]\n\nOriginal box", true)).toBe("Original box");
  });
});
