/** État souhaité d'une recherche : valeurs stockées dans `searches.condition`. */
export const SEARCH_CONDITIONS = [
  { value: "new", key: "new", legacyLabel: "Neuf / Jamais utilisé" },
  { value: "very_good", key: "veryGood", legacyLabel: "Très bon état" },
  { value: "good", key: "good", legacyLabel: "Bon état" },
  { value: "wear_accepted", key: "wearAccepted", legacyLabel: "Usures acceptées" },
] as const;

export type SearchCondition = (typeof SEARCH_CONDITIONS)[number]["value"];

const LEGACY_PREFIX = /^\s*\[État souhaité\s*:\s*([^\]\n]*)\]\s*/;
const ANY_BRACKET_PREFIX = /^\s*\[[^\]\n]{1,80}\]\s*/;

/** Vrai si la description commence par l'ancien préfixe « [État souhaité : …] ». */
export const hasConditionPrefix = (description?: string | null) => !!description && LEGACY_PREFIX.test(description);

/** État d'une recherche : la colonne d'abord, sinon l'ancien préfixe de la description. */
export const getSearchCondition = (search: { condition?: string | null; description?: string | null }): SearchCondition | null => {
  const stored = SEARCH_CONDITIONS.find((c) => c.value === search.condition);
  if (stored) return stored.value;
  const legacy = search.description?.match(LEGACY_PREFIX)?.[1]?.trim();
  return SEARCH_CONDITIONS.find((c) => c.legacyLabel === legacy)?.value ?? null;
};

/** Clé de traduction (`postSearch.conditions.*`) de l'état, ou null. */
export const getSearchConditionLabelKey = (search: { condition?: string | null; description?: string | null }) => {
  const value = getSearchCondition(search);
  const key = SEARCH_CONDITIONS.find((c) => c.value === value)?.key;
  return key ? `postSearch.conditions.${key}` : null;
};

/**
 * Description sans l'ancien préfixe d'état. `translatedPrefix` : le texte est la traduction
 * d'une description préfixée, on retire alors son premier bloc entre crochets.
 */
export const stripConditionPrefix = (description?: string | null, translatedPrefix = false): string | null => {
  if (!description) return null;
  const pattern = LEGACY_PREFIX.test(description) ? LEGACY_PREFIX : translatedPrefix ? ANY_BRACKET_PREFIX : null;
  const text = (pattern ? description.replace(pattern, "") : description).trim();
  return text || null;
};
