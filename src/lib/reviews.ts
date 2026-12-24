/** Donner un avis : fenêtre, critères et faits d'une vente, sans accès aux données. */
import type { ReviewRole } from "./reviewDisplay";

/** Mêmes durées que le serveur (`supabase/functions/_shared/reviews.ts` et les fonctions SQL). */
export const REVIEW_WINDOW_HOURS = 72;
export const REVIEW_REMINDER_HOURS = 48;
export const REVIEW_COMMENT_MAX = 500;
/** À cette note ou moins, un motif est obligatoire. */
export const REVIEW_LOW_RATING = 3;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface ReviewableSale {
  reviews_opened_at?: string | null;
  dispute_status?: string | null;
  dispute_open?: boolean | null;
}

/** Mon avis pour une vente (le serveur ne me laisse lire que le mien tant qu'il n'est pas publié). */
export interface MyReview {
  id: string;
  rating: number;
  criteria: unknown;
  low_reason: string | null;
  comment: string | null;
  published_at: string | null;
}

export function reviewDeadline(sale: ReviewableSale | null | undefined): Date | null {
  if (!sale?.reviews_opened_at) return null;
  return new Date(new Date(sale.reviews_opened_at).getTime() + REVIEW_WINDOW_HOURS * HOUR);
}

/** `myReview` : `null` = aucun avis de ma part ; `undefined` = pas encore lu, donc rien n'est proposé. */
export function canReview(
  sale: ReviewableSale | null | undefined,
  myReview: Pick<MyReview, "published_at"> | null | undefined,
  now: number = Date.now(),
): boolean {
  const deadline = reviewDeadline(sale);
  if (!sale || !deadline || myReview === undefined) return false;
  if (now >= deadline.getTime()) return false;
  if (sale.dispute_status != null || sale.dispute_open) return false;
  return !myReview?.published_at;
}

/** Critères selon le rôle de la personne notée. */
export const reviewCriteria = (role: ReviewRole): string[] =>
  role === "findr" ? ["conformity", "packaging", "communication"] : ["communication", "reactivity", "clarity"];

/** Clé du libellé d'une note de 1 à 5. */
export const ratingLabel = (rating: number): string => `review.rating.${rating}`;

export const lowReasons = ["not_conform", "damaged", "shipping_slow", "communication", "other"].map((value) => ({
  value,
  labelKey: `review.lowReasons.${value}`,
}));

export interface SaleDates {
  accepted_at?: string | null;
  label_provided_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  reviews_opened_at?: string | null;
}

export interface SaleFacts {
  label_days?: number;
  ship_days?: number;
  on_time?: boolean;
  receipt_days?: number;
}

/**
 * Faits d'une vente pour le récapitulatif. Miroir d'affichage de la fonction SQL `review_facts`
 * (réservée au serveur) : seuls les faits enregistrés avec l'avis par la base font foi.
 */
export function saleFacts(sale: SaleDates | null | undefined): SaleFacts {
  if (!sale) return {};
  const time = (v: string | null | undefined) => (v ? new Date(v).getTime() : null);
  const accepted = time(sale.accepted_at);
  const label = time(sale.label_provided_at);
  const shipped = time(sale.shipped_at);
  const delivered = time(sale.delivered_at);
  const opened = time(sale.reviews_opened_at);
  const days = (from: number, to: number) => Math.max(0, Math.floor((to - from) / DAY));
  const facts: SaleFacts = {};
  if (accepted != null && label != null) facts.label_days = days(accepted, label);
  const shipFrom = label ?? accepted;
  if (shipped != null && shipFrom != null) facts.ship_days = days(shipFrom, shipped);
  if (shipped != null && label != null) facts.on_time = shipped <= label + 7 * DAY;
  if (delivered != null && opened != null) facts.receipt_days = days(delivered, opened);
  return facts;
}

/** Pastilles de faits, clés sous `review.facts` ; une clé absente ne produit rien. */
export function formatFacts(facts: unknown): { key: string; days?: number }[] {
  if (!facts || typeof facts !== "object") return [];
  const values = facts as Record<string, unknown>;
  const out: { key: string; days?: number }[] = [];
  const delay = (field: string, name: string) => {
    const value = values[field];
    if (typeof value !== "number" || value < 0) return;
    out.push(value === 0 ? { key: `${name}SameDay` } : { key: name, days: value });
  };
  delay("ship_days", "shipped");
  if (typeof values.on_time === "boolean") out.push({ key: values.on_time ? "onTime" : "late" });
  delay("label_days", "label");
  delay("receipt_days", "receipt");
  return out;
}

/** Délai annoncé avant la publication automatique. */
export function revealDelay(deadline: Date, now: number = Date.now()): { key: "hours" | "tomorrow" | "days"; days?: number } {
  const hours = (deadline.getTime() - now) / HOUR;
  if (hours < 24) return { key: "hours" };
  if (hours < 48) return { key: "tomorrow" };
  return { key: "days", days: Math.ceil(hours / 24) };
}

const SERVER_ERRORS: Record<string, string> = {
  review_window_closed: "review.errors.windowClosed",
  review_already_published: "review.errors.alreadyGiven",
  review_dispute: "review.errors.dispute",
};

/** Le message du serveur n'est jamais affiché : il choisit seulement un texte traduit. */
export function reviewErrorKey(message: string | null | undefined): string {
  const code = Object.keys(SERVER_ERRORS).find((c) => message?.includes(c));
  return code ? SERVER_ERRORS[code] : "review.errors.generic";
}
