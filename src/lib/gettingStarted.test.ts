import { describe, it, expect } from "vitest";
import { buildStartSteps, shouldShowStartCard, startStepIds, START_STEP_PATHS } from "./gettingStarted";

const EMPTY = { onboarding_goal: "both", stripe_onboarding_complete: false };
const ADDRESS = { ship_from_street: "1 rue de Paris", ship_from_postal_code: "75001", ship_from_city: "Paris", ship_from_phone: "0612345678", ship_from_email: "a@b.fr" };

describe("Pour bien démarrer : étapes par objectif", () => {
  it("buyr : seulement la première recherche", () => {
    expect(startStepIds("buyr")).toEqual(["search"]);
  });
  it("findr : adresse d'expédition puis versements", () => {
    expect(startStepIds("findr")).toEqual(["shipFrom", "stripe"]);
  });
  it("both, objectif absent ou inconnu : les trois", () => {
    for (const goal of ["both", null, undefined, "autre"]) {
      expect(startStepIds(goal)).toEqual(["search", "shipFrom", "stripe"]);
    }
  });
  it("destinations des boutons", () => {
    expect(START_STEP_PATHS.search).toBe("/poster");
    expect(START_STEP_PATHS.shipFrom).toBe("/parametres#adresse");
    expect(START_STEP_PATHS.stripe).toBeNull();
  });
});

describe("Pour bien démarrer : état terminé de chaque étape", () => {
  const done = (profile: any, count: number) =>
    Object.fromEntries(buildStartSteps(profile, count).map((s) => [s.id, s.done]));

  it("rien de fait : aucune étape terminée, la première est en cours", () => {
    const steps = buildStartSteps(EMPTY, 0);
    expect(steps.map((s) => s.done)).toEqual([false, false, false]);
    expect(steps.map((s) => s.current)).toEqual([true, false, false]);
    expect(steps.map((s) => s.number)).toEqual([1, 2, 3]);
  });
  it("étape 1 terminée dès une recherche", () => {
    expect(done(EMPTY, 1)).toEqual({ search: true, shipFrom: false, stripe: false });
  });
  it("étape 2 terminée quand l'adresse d'expédition est complète", () => {
    expect(done({ ...EMPTY, ...ADDRESS }, 0)).toEqual({ search: false, shipFrom: true, stripe: false });
    expect(done({ ...EMPTY, ...ADDRESS, ship_from_city: null }, 0).shipFrom).toBe(false);
  });
  it("étape 3 terminée quand l'inscription Stripe est complète", () => {
    expect(done({ ...EMPTY, stripe_onboarding_complete: true }, 0)).toEqual({ search: false, shipFrom: false, stripe: true });
    expect(done({ onboarding_goal: "both", stripe_onboarding_complete: null }, 0).stripe).toBe(false);
  });
  it("l'étape en cours est la première non terminée", () => {
    const steps = buildStartSteps({ ...EMPTY, ...ADDRESS }, 1);
    expect(steps.find((s) => s.current)?.id).toBe("stripe");
  });
  it("findr : étapes numérotées 1 et 2", () => {
    expect(buildStartSteps({ ...EMPTY, onboarding_goal: "findr" }, 0).map((s) => [s.id, s.number])).toEqual([["shipFrom", 1], ["stripe", 2]]);
  });
});

describe("Pour bien démarrer : disparition", () => {
  it("visible tant qu'une étape reste à faire", () => {
    expect(shouldShowStartCard(null, buildStartSteps(EMPTY, 1))).toBe(true);
  });
  it("masquée : disparaît même avec des étapes à faire", () => {
    expect(shouldShowStartCard("2026-12-09T10:00:00Z", buildStartSteps(EMPTY, 0))).toBe(false);
  });
  it("tout est fait : disparaît", () => {
    expect(shouldShowStartCard(null, buildStartSteps({ ...EMPTY, ...ADDRESS, stripe_onboarding_complete: true }, 2))).toBe(false);
  });
  it("buyr : disparaît dès la première recherche, sans adresse ni Stripe", () => {
    expect(shouldShowStartCard(null, buildStartSteps({ ...EMPTY, onboarding_goal: "buyr" }, 1))).toBe(false);
    expect(shouldShowStartCard(null, buildStartSteps({ ...EMPTY, onboarding_goal: "buyr" }, 0))).toBe(true);
  });
});
