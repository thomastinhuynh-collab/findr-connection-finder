/**
 * Règles de déclenchement des alertes findr.
 * Miroir exact de `supabase/functions/_shared/alertMatching.ts` : les deux copies
 * sont couvertes par `src/lib/alertMatching.test.ts`, comme pour `fees.ts`.
 */

/** Une alerte : mot-clé, catégorie, sous-catégorie — au moins un mot-clé ou une catégorie. */
export interface AlertTarget {
  keyword: string | null;
  category: string | null;
  subcategory: string | null;
}

/** Une recherche candidate, telle qu'on la lit pour la comparer aux alertes. */
export interface SearchCandidate {
  id: string;
  title: string;
  description: string | null;
  category: string;
  subcategory: string | null;
  user_id: string;
}

const filled = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value.trim() !== "";

/** Le mot-clé est cherché dans le titre et la description, sans tenir compte de la casse. */
export function keywordMatches(keyword: string, search: SearchCandidate): boolean {
  const needle = keyword.trim().toLowerCase();
  if (!needle) return false;
  return (
    search.title.toLowerCase().includes(needle) ||
    (search.description ?? "").toLowerCase().includes(needle)
  );
}

/**
 * Toutes les conditions renseignées de l'alerte doivent être remplies :
 * un mot-clé seul, une catégorie seule, ou les deux (la recherche doit alors satisfaire les deux).
 * Une sous-catégorie renseignée s'ajoute à sa catégorie.
 * Une alerte sans aucun critère ne déclenche rien.
 */
export function alertMatchesSearch(alert: AlertTarget, search: SearchCandidate): boolean {
  if (!filled(alert.keyword) && !filled(alert.category) && !filled(alert.subcategory)) return false;
  if (filled(alert.keyword) && !keywordMatches(alert.keyword, search)) return false;
  if (filled(alert.category) && (search.category ?? "").trim() !== alert.category.trim()) return false;
  if (filled(alert.subcategory) && (search.subcategory ?? "").trim() !== alert.subcategory.trim()) return false;
  return true;
}

/**
 * Recherches correspondant à au moins une alerte du destinataire,
 * sans doublon et sans les recherches qu'il a lui-même publiées.
 */
export function searchesForAlerts(
  alerts: readonly AlertTarget[],
  searches: readonly SearchCandidate[],
  ownerId: string,
): SearchCandidate[] {
  const seen = new Set<string>();
  const matches: SearchCandidate[] = [];
  for (const search of searches) {
    if (search.user_id === ownerId || seen.has(search.id)) continue;
    if (alerts.some((alert) => alertMatchesSearch(alert, search))) {
      seen.add(search.id);
      matches.push(search);
    }
  }
  return matches;
}
