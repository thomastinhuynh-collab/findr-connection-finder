// Règles partagées de l'export et de la suppression de compte (RGPD).
// Aucune de ces fonctions n'accède à la base : elles décident à partir de lignes déjà lues,
// et sont couvertes par src/lib/accountData.test.ts.

/** Statuts de paiement où la vente est close : plus rien n'est attendu des deux parties. */
export const FINISHED_PAYMENT_STATUSES = ["termine", "annule"] as const;

/** Statut posé par l'ouverture de la caisse : aucune somme n'est encore encaissée. */
export const PENDING_PAYMENT_STATUS = "en_attente_paiement";

export const DEPARTURE_PROPOSAL_STATUSES = ["pending", "accepted_pending"] as const;
// Statut déjà proposé dans EditSearch : la recherche n'est plus une annonce publique active.
export const DEPARTURE_SEARCH_STATUS = "paused";

/** Seules les réservations sans paiement enregistré peuvent être annulées au départ. */
export function isUnpaidReservation(paymentStatus: string | null | undefined): boolean {
  return paymentStatus == null || paymentStatus === "" || paymentStatus === PENDING_PAYMENT_STATUS;
}

/** Durée de vie par défaut d'une session de caisse Stripe : au-delà, le paiement ne peut plus aboutir. */
export const CHECKOUT_SESSION_LIFETIME_HOURS = 24;

/**
 * Une vente est « non terminée » dès qu'un paiement est enregistré et n'est ni terminé ni annulé.
 * Une réservation sans paiement n'est pas une vente : c'est une demande d'exclusivité.
 * L'ouverture de la caisse n'est pas non plus une vente : rien n'est encore encaissé.
 */
export function isUnfinishedSale(paymentStatus: string | null | undefined): boolean {
  const s = (paymentStatus ?? "").trim();
  return s !== "" && s !== PENDING_PAYMENT_STATUS && !(FINISHED_PAYMENT_STATUSES as readonly string[]).includes(s);
}

/**
 * Une caisse ouverte depuis moins de 24 h peut encore être payée : elle bloque la suppression,
 * sinon le paiement aboutirait sur un compte supprimé. Passé ce délai la session est morte,
 * et la réservation abandonnée ne retient plus personne.
 */
export function isBlockingPendingPayment(
  paymentStatus: string | null | undefined,
  updatedAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if ((paymentStatus ?? "").trim() !== PENDING_PAYMENT_STATUS) return false;
  const at = Date.parse(updatedAt ?? "");
  if (Number.isNaN(at)) return true;
  return now - at < CHECKOUT_SESSION_LIFETIME_HOURS * HOUR_MS;
}

/** Statuts de litige qui closent la réclamation. */
export const CLOSED_DISPUTE_STATUSES = ["resolu", "resolved", "closed", "ferme"] as const;

/** Réclamation ouverte : litige signalé, ou statut de litige qui n'est pas clos. */
export function isOpenDispute(r: { dispute_open?: boolean | null; dispute_status?: string | null }): boolean {
  if (r.dispute_open === true) return true;
  const s = (r.dispute_status ?? "").trim().toLowerCase();
  return s !== "" && !(CLOSED_DISPUTE_STATUSES as readonly string[]).includes(s);
}

export type DeletionBlock = "sale" | "dispute" | "checkout" | null;

/** Motif de refus de suppression du compte, ou null si rien n'empêche de supprimer. */
export function deletionBlockReason(
  reservations: {
    payment_status?: string | null;
    dispute_open?: boolean | null;
    dispute_status?: string | null;
    updated_at?: string | null;
  }[],
  now = Date.now(),
): DeletionBlock {
  if (reservations.some((r) => isUnfinishedSale(r.payment_status))) return "sale";
  if (reservations.some(isOpenDispute)) return "dispute";
  if (reservations.some((r) => isBlockingPendingPayment(r.payment_status, r.updated_at, now))) return "checkout";
  return null;
}

/**
 * Le profil est anonymisé plutôt que supprimé quand la comptabilité ou les avis exigent d'en garder la trace.
 * Sans vente terminée ni avis, rien ne justifie de le conserver.
 */
export function shouldAnonymizeProfile({ finishedSales, reviews }: { finishedSales: number; reviews: number }): boolean {
  return finishedSales > 0 || reviews > 0;
}

export const ANONYMOUS_PROFILE_NAME = "Ancien membre";

/**
 * Champs personnels remis à zéro dans le profil anonymisé.
 * Les références Stripe et les soldes sont volontairement conservés : la comptabilité les exige.
 */
export function anonymizedProfileFields(): Record<string, unknown> {
  return {
    full_name: ANONYMOUS_PROFILE_NAME,
    avatar_url: null,
    banner_url: null,
    bio: null,
    city: null,
    preferred_relay_point: null,
    ship_from_first_name: null,
    ship_from_last_name: null,
    ship_from_street: null,
    ship_from_postal_code: null,
    ship_from_city: null,
    ship_from_phone: null,
    ship_from_email: null,
    onboarding_goal: null,
    onboarding_dismissed_at: null,
  };
}

/** Une seule exportation par utilisateur et par 24 h. */
export const EXPORT_RATE_LIMIT_HOURS = 24;
const HOUR_MS = 3600_000;

/** "export_rate_limited" si la dernière exportation date de moins de 24 h, sinon null. */
export function exportRateLimitError(lastRequestedAt: string | null | undefined, now = Date.now()): "export_rate_limited" | null {
  if (!lastRequestedAt) return null;
  const at = Date.parse(lastRequestedAt);
  if (Number.isNaN(at)) return null;
  return now - at < EXPORT_RATE_LIMIT_HOURS * HOUR_MS ? "export_rate_limited" : null;
}

/** Heures qu'il reste à attendre avant de pouvoir exporter de nouveau ; 0 quand rien n'est attendu. */
export function exportRetryAfterHours(lastRequestedAt: string | null | undefined, now = Date.now()): number {
  if (!lastRequestedAt) return 0;
  const at = Date.parse(lastRequestedAt);
  if (Number.isNaN(at)) return 0;
  const remaining = EXPORT_RATE_LIMIT_HOURS * HOUR_MS - (now - at);
  return remaining > 0 ? Math.ceil(remaining / HOUR_MS) : 0;
}

/**
 * Colonnes rendues à l'utilisateur connecté.
 * Les identifiants Stripe (stripe_account_id, stripe_payment_intent_id, stripe_transfer_id),
 * l'adresse de l'autre partie (delivery_address, delivery_relay_point, ship_from) et les marqueurs
 * de recouvrement (negative_balance, payout_hold) n'y figurent jamais.
 */
export const EXPORT_COLUMNS = {
  profile: [
    "full_name", "avatar_url", "bio", "is_findr", "is_premium", "xp_points", "level", "city", "banner_url",
    "preferred_relay_point", "ship_from_first_name", "ship_from_last_name", "ship_from_street",
    "ship_from_postal_code", "ship_from_city", "ship_from_country", "ship_from_phone", "ship_from_email",
    "ship_from_updated_at", "notify_message_emails", "onboarding_goal", "onboarding_dismissed_at",
    "created_at", "updated_at",
  ],
  searches: [
    "id", "title", "description", "category", "subcategory", "brand", "condition", "budget_min", "budget_max",
    "urgency", "image_url", "image_urls", "status", "is_featured", "deadline", "source_lang", "created_at", "updated_at",
  ],
  proposals: [
    "id", "search_id", "title", "description", "proposed_price", "image_urls", "status", "object_size",
    "parcel_weight_kg", "source_lang", "created_at", "updated_at",
  ],
  messages: ["id", "search_id", "sender_id", "receiver_id", "content", "images", "is_read", "hidden_at", "hidden_reason", "created_at"],
  evaluations: [
    "id", "from_user_id", "to_user_id", "search_id", "reservation_id", "rating", "comment", "criteria", "low_reason",
    "facts", "item_title", "recipient_role", "is_automatic", "published_at", "reply_text", "replied_at", "created_at",
  ],
  reservations: [
    "id", "search_id", "findr_id", "buyr_id", "proposal_id", "justification", "requested_duration_days",
    "approved_duration_days", "status", "expires_at", "object_price", "buyr_fee", "findr_fee", "total_buyr_amount",
    "findr_payout_amount", "payment_status", "tracking_number", "carrier", "tracking_status", "tracking_recognized",
    "tracking_first_event_at", "tracking_checked_at", "tracking_review_notified_at", "tracking_carrier_key",
    "tracking_number_key", "tracking_last_attempt_at", "shipped_at", "delivered_at", "delivery_type", "dispute_open",
    "dispute_status", "dispute_reason", "dispute_description", "dispute_photo_url", "dispute_resolution_type",
    "dispute_resolution_notes", "dispute_opened_at", "dispute_resolved_at", "renewal_count", "renewal_requested",
    "accepted_at", "label_provided_at", "label_path", "label_carrier", "label_tracking_number", "label_deadline_at",
    "label_rejected_at", "label_rejection_count", "dropoff_declared_at", "label_reminder_24h_at", "label_reminder_48h_at",
    "scan_reminder_2d_at", "scan_reminder_5d_at", "reviews_opened_at", "reviews_reminded_at", "reviews_closed_at",
    "lost_notified_at", "expired_without_proposal", "created_at", "updated_at",
  ],
  favorites: ["id", "search_id", "created_at"],
  keyword_alerts: ["id", "keyword", "category", "subcategory", "created_at"],
  notifications: ["id", "type", "title", "message", "link", "is_read", "created_at"],
} as const;

/**
 * Lien de notification tel qu'il est rendu dans l'export.
 * Le paramètre `with` porte l'identifiant de l'autre membre de la conversation : il est retiré,
 * et il ne reste que le chemin de la page. Les autres paramètres, qui ne nomment personne, sont conservés.
 */
export function exportNotificationLink(link: string | null | undefined): string | null {
  if (link == null) return null;
  const queryStart = link.indexOf("?");
  if (queryStart === -1) return link;
  const base = link.slice(0, queryStart);
  const kept = link
    .slice(queryStart + 1)
    .split("&")
    .filter((part) => part !== "" && part !== "with" && !part.startsWith("with="));
  return kept.length > 0 ? `${base}?${kept.join("&")}` : base;
}

/**
 * Recherches à supprimer : celles qui n'ont laissé aucune trace (vente, avis ou conversation).
 * Une recherche liée à une réservation, un avis ou un message est conservée : sa suppression
 * emporterait des données qui n'appartiennent pas seulement à la personne qui part.
 */
export function searchIdsToDelete(searchIds: string[], referencedSearchIds: Iterable<string>): string[] {
  const referenced = new Set(referencedSearchIds);
  return searchIds.filter((id) => !referenced.has(id));
}
