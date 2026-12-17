import { describe, it, expect } from "vitest";
import { shouldShowWelcome, isRecentAccount, welcomeDestination, needsShipFromStep, LATER_ONBOARDING_GOAL, DEFAULT_ONBOARDING_GOAL } from "./onboarding";

const NOW = new Date("2026-12-09T12:00:00Z").getTime();
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();

describe("écran de bienvenue : règle d'affichage", () => {
  it("compte neuf sans choix ni fermeture : affiché", () => {
    expect(shouldShowWelcome({ createdAt: ago(0.1), goal: null, dismissedAt: null }, NOW)).toBe(true);
    expect(shouldShowWelcome({ createdAt: ago(23.9), goal: null, dismissedAt: null }, NOW)).toBe(true);
  });
  it("compte ancien : jamais affiché, même sans choix", () => {
    expect(shouldShowWelcome({ createdAt: ago(24), goal: null, dismissedAt: null }, NOW)).toBe(false);
    expect(shouldShowWelcome({ createdAt: ago(24 * 90), goal: null, dismissedAt: null }, NOW)).toBe(false);
  });
  it("objectif déjà rempli : jamais affiché, même sur un compte neuf", () => {
    for (const goal of ["buyr", "findr", "both"]) {
      expect(shouldShowWelcome({ createdAt: ago(1), goal, dismissedAt: null }, NOW)).toBe(false);
    }
  });
  it("guide fermé : jamais affiché", () => {
    expect(shouldShowWelcome({ createdAt: ago(1), goal: null, dismissedAt: ago(0.5) }, NOW)).toBe(false);
  });
  it("date de création absente ou illisible : jamais affiché", () => {
    expect(isRecentAccount(undefined, NOW)).toBe(false);
    expect(isRecentAccount("pas une date", NOW)).toBe(false);
    expect(shouldShowWelcome({ createdAt: null, goal: null, dismissedAt: null }, NOW)).toBe(false);
  });
  it("destinations : buyr et both vers /poster, findr vers /mon-espace ; « Plus tard » enregistre both", () => {
    expect(welcomeDestination("buyr")).toBe("/poster");
    expect(welcomeDestination("both")).toBe("/poster");
    expect(welcomeDestination("findr")).toBe("/mon-espace");
    expect(LATER_ONBOARDING_GOAL).toBe("both");
    expect(DEFAULT_ONBOARDING_GOAL).toBe("buyr");
  });
});

describe("écran de bienvenue : étape des coordonnées d'expédition", () => {
  const complete = { ship_from_street: "1 rue de Paris", ship_from_postal_code: "75001", ship_from_city: "Paris", ship_from_phone: "0612345678", ship_from_email: "a@b.fr" };
  it("findr et both sans coordonnées complètes : étape proposée", () => {
    expect(needsShipFromStep("findr", {})).toBe(true);
    expect(needsShipFromStep("both", null)).toBe(true);
    expect(needsShipFromStep("findr", { ...complete, ship_from_phone: null })).toBe(true);
    expect(needsShipFromStep("findr", { ...complete, ship_from_email: "" })).toBe(true);
  });
  it("buyr : jamais ; coordonnées déjà complètes : jamais", () => {
    expect(needsShipFromStep("buyr", {})).toBe(false);
    expect(needsShipFromStep("findr", complete)).toBe(false);
    expect(needsShipFromStep("both", complete)).toBe(false);
  });
});
