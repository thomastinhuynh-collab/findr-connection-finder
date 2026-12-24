/** Règles d'affichage des avis (page « Les avis »), sans accès aux données. */

export type ReviewRole = "findr" | "buyr";

export const REVIEW_PAGE_SIZE = 20;
export const REVIEW_REPLY_MAX = 300;
export const REVIEW_REPORT_MAX = 300;
/** Même durée que la fenêtre des avis côté serveur. */
export const REVIEW_WINDOW_HOURS = 72;

const CRITERIA_ORDER = ["conformity", "packaging", "communication", "reactivity", "clarity"];

const ROLE_COLORS: Record<ReviewRole, string> = { findr: "#D9BB87", buyr: "#3B507D" };

/** Les anciens avis n'ont pas de rôle : contour neutre, pas de pastille. */
export const reviewRole = (role: string | null | undefined): ReviewRole | null =>
  role === "findr" || role === "buyr" ? role : null;

export const reviewColor = (role: string | null | undefined): string => {
  const known = reviewRole(role);
  return known ? ROLE_COLORS[known] : "#E8E0D4";
};

/** Visible par tous : publié, ou ancien avis sans vente rattachée. */
export const isPublishedReview = (r: { published_at: string | null; reservation_id: string | null }) =>
  !!r.published_at || !r.reservation_id;

export function criteriaEntries(criteria: unknown): { key: string; value: number }[] {
  if (!criteria || typeof criteria !== "object") return [];
  const values = criteria as Record<string, unknown>;
  return CRITERIA_ORDER.filter((key) => typeof values[key] === "number").map((key) => ({ key, value: values[key] as number }));
}

const days = (facts: unknown, key: string): number | null => {
  const value = facts && typeof facts === "object" ? (facts as Record<string, unknown>)[key] : undefined;
  return typeof value === "number" && value >= 0 ? value : null;
};

/** Pastilles de faits : seuls ceux qui concernent la personne notée ; clés sous `reviewsPage.facts`. */
export function formatFacts(facts: unknown, recipientRole: string | null | undefined): { key: string; days?: number }[] {
  const role = reviewRole(recipientRole);
  if (!role || !facts || typeof facts !== "object") return [];
  const out: { key: string; days?: number }[] = [];
  const delay = (field: string, name: string) => {
    const value = days(facts, field);
    if (value === 0) out.push({ key: `${name}SameDay` });
    else if (value != null) out.push({ key: name, days: value });
  };
  if (role === "findr") {
    delay("ship_days", "shipped");
    if ((facts as Record<string, unknown>).on_time === true) out.push({ key: "onTime" });
  } else {
    delay("label_days", "label");
    delay("receipt_days", "receipt");
  }
  return out;
}

/** Délai moyen d'expédition sur les avis reçus en tant que findr, à une décimale. */
export function averageShipDays(reviews: { recipient_role: string | null; facts: unknown }[]): number | null {
  const values = reviews
    .filter((r) => r.recipient_role === "findr")
    .map((r) => days(r.facts, "ship_days"))
    .filter((v): v is number => v != null);
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

/** Répartition de 5 à 1 étoile sur les avis chargés. */
export function starDistribution(reviews: { rating: number }[]): { stars: number; count: number }[] {
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));
}

export function relativeDate(iso: string, language: string, now: number = Date.now()): string {
  const elapsed = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86_400_000));
  const format = new Intl.RelativeTimeFormat(language.startsWith("en") ? "en" : "fr", { numeric: "auto" });
  if (elapsed < 7) return format.format(-elapsed, "day");
  if (elapsed < 30) return format.format(-Math.floor(elapsed / 7), "week");
  if (elapsed < 365) return format.format(-Math.floor(elapsed / 30), "month");
  return format.format(-Math.floor(elapsed / 365), "year");
}

export const publicationDeadline = (openedAt: string): Date =>
  new Date(new Date(openedAt).getTime() + REVIEW_WINDOW_HOURS * 3_600_000);

export const firstName = (fullName: string | null | undefined): string => fullName?.trim().split(/\s+/)[0] ?? "";

/** « d’Olga », « de Marie » : clé `_elided` en français devant une voyelle ou un h. */
export const elidedKey = (key: string, name: string): string =>
  /^[aeiouhàâäéèêëîïôöùûü]/i.test(name) ? `${key}_elided` : key;
