// Forme et mise en forme des totaux renvoyés par la fonction SQL admin_kpis() (db/manual-migrations/11_admin_kpis.sql).

export interface AdminKpis {
  members_total: number;
  members_new_7d: number;
  members_unconfirmed: number;
  searches_total: number;
  searches_open: number;
  proposals_total: number;
  searches_72h_eligible: number;
  searches_72h_answered: number;
  first_proposal_median_hours: number | null;
  sales_by_status: Record<string, number>;
  completed_total_paid: number;
  completed_object_total: number;
  reviews_total: number;
  reviews_average: number | null;
  reviews_automatic: number;
}

/** Ordre d'une vente, de l'étiquette attendue à l'annulation. */
export const SALE_STATUS_ORDER = [
  "paye_attente_etiquette",
  "etiquette_refusee",
  "paye_en_attente_reception",
  "expedie",
  "livre",
  "versement_en_revue",
  "termine",
  "annule",
];

/** Tous les statuts connus (même à 0), puis les statuts inattendus pour qu'aucune vente ne disparaisse. */
export function salesRows(byStatus: Record<string, number>): { status: string; total: number }[] {
  const unknown = Object.keys(byStatus).filter((s) => !SALE_STATUS_ORDER.includes(s)).sort();
  return [...SALE_STATUS_ORDER, ...unknown].map((status) => ({ status, total: byStatus[status] ?? 0 }));
}

/** Pourcentage arrondi, ou null tant qu'aucune recherche n'a 72 h. */
export function answerRate(answered: number, eligible: number): number | null {
  return eligible > 0 ? Math.round((answered / eligible) * 100) : null;
}

/** Délai lisible : minutes sous une heure, heures sous deux jours, jours ensuite. */
export function delayParts(hours: number): { unit: "minutes" | "hours" | "days"; value: number } {
  if (hours < 1) return { unit: "minutes", value: Math.round(hours * 60) };
  if (hours < 48) return { unit: "hours", value: Math.round(hours * 10) / 10 };
  return { unit: "days", value: Math.round((hours / 24) * 10) / 10 };
}
