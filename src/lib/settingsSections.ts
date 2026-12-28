// Rubriques de la page Paramètres, choisies par l'ancre (/parametres#adresse).
export type SettingsSection = "profil" | "adresse" | "notifications" | "donnees";
export const SETTINGS_SECTIONS: SettingsSection[] = ["profil", "adresse", "notifications", "donnees"];
export const DEFAULT_SETTINGS_SECTION: SettingsSection = "profil";

/** Rubrique désignée par l'ancre ; null sans ancre ou avec une ancre inconnue (liste sur téléphone, première rubrique sur ordinateur). */
export function settingsSectionFromHash(hash: string): SettingsSection | null {
  const h = hash.replace(/^#/, "");
  return (SETTINGS_SECTIONS as string[]).includes(h) ? (h as SettingsSection) : null;
}

/** Actions en attente par rubrique, à partir des éléments « À faire maintenant ». */
export function settingsPendingCounts(items: { kind: string }[] | null | undefined): Record<SettingsSection, number> {
  return {
    profil: 0,
    adresse: (items || []).filter((it) => it.kind === "shipFrom").length,
    notifications: 0,
    donnees: 0,
  };
}

export const settingsHref = (section: SettingsSection) => `/parametres#${section}`;
