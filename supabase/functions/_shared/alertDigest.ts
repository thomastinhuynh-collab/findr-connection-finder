// Règles du regroupement quotidien des alertes findr : une seule email par membre et par jour,
// listant les nouvelles recherches correspondantes. Aucune donnée n'est écrite ici.

import { searchesForAlerts, type AlertTarget, type SearchCandidate } from "./alertMatching.ts";

/** Le réglage `alert_digest_enabled`, relu à chaque exécution ; toute autre valeur vaut « éteint ». */
export function parseAlertDigestEnabled(value: unknown): boolean {
  return value === true;
}

/** Une ligne du regroupement : une recherche correspondante et la catégorie à afficher. */
export interface AlertDigestRow {
  id: string;
  title: string;
  category: string | null;
}

/**
 * Les recherches déjà triées de la plus récente à la plus ancienne, coupées à `limit`,
 * avec le reste compté à part pour la phrase « et N autres ».
 */
export function alertDigestRows(
  searches: readonly SearchCandidate[],
  limit = 5,
): { rows: AlertDigestRow[]; otherCount: number } {
  return {
    rows: searches.slice(0, limit).map((s) => ({ id: s.id, title: s.title, category: s.category || null })),
    otherCount: Math.max(0, searches.length - limit),
  };
}

/** Jour UTC au format YYYY-MM-DD : la clé d'idempotence change au changement de jour. */
export function alertDigestDay(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/**
 * Clé d'idempotence UUID : une relance du même jour pour le même membre renvoie la même clé,
 * donc Brevo ne renvoie pas la même email deux fois.
 */
export async function alertDigestKey(userId: string, day: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`alert-digest:${userId}:${day}`));
  const bytes = new Uint8Array(hash).slice(0, 16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Recherches de la fenêtre qui correspondent aux alertes d'un membre, hors ses propres recherches. */
export function alertDigestMatches(
  alerts: readonly AlertTarget[],
  searches: readonly SearchCandidate[],
  ownerId: string,
): SearchCandidate[] {
  return searchesForAlerts(alerts, searches, ownerId);
}
