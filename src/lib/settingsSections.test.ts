import { describe, it, expect } from "vitest";
import { settingsSectionFromHash, settingsPendingCounts, settingsHref, SETTINGS_SECTIONS, DEFAULT_SETTINGS_SECTION } from "./settingsSections";

describe("rubriques des Paramètres", () => {
  it("quatre rubriques, « Mon profil » en premier", () => {
    expect(SETTINGS_SECTIONS).toEqual(["profil", "adresse", "notifications", "donnees"]);
    expect(DEFAULT_SETTINGS_SECTION).toBe("profil");
  });
  it("l'ancre choisit la rubrique", () => {
    expect(settingsSectionFromHash("#adresse")).toBe("adresse");
    expect(settingsSectionFromHash("#notifications")).toBe("notifications");
    expect(settingsSectionFromHash("#profil")).toBe("profil");
    expect(settingsSectionFromHash("#donnees")).toBe("donnees");
    expect(settingsHref("adresse")).toBe("/parametres#adresse");
  });
  it("sans ancre ou avec une ancre inconnue : aucune rubrique désignée", () => {
    expect(settingsSectionFromHash("")).toBeNull();
    expect(settingsSectionFromHash("#paiements")).toBeNull();
  });
  it("pastille dorée sur l'adresse quand elle manque, jamais ailleurs", () => {
    expect(settingsPendingCounts([{ kind: "shipFrom" }, { kind: "stripe" }, { kind: "message" }])).toEqual({ profil: 0, adresse: 1, notifications: 0, donnees: 0 });
    expect(settingsPendingCounts(null)).toEqual({ profil: 0, adresse: 0, notifications: 0, donnees: 0 });
  });
});
