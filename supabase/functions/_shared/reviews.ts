// Avis de fin de vente : ouverture de la fenêtre, relance à 48 h, clôture à 72 h.
// Les règles d'écriture et de publication des avis vivent dans les fonctions SQL
// (submit_evaluation, close_review_window) ; ce module ne fait qu'ouvrir, relancer et déclencher.
import { sendEmailToUser } from "./brevo.ts";

export const REVIEW_REMINDER_HOURS = 48;
export const REVIEW_WINDOW_HOURS = 72;
const HOUR = 3_600_000;
const BATCH = 100;

// deno-lint-ignore no-explicit-any
type Admin = any;
type SendEmail = typeof sendEmailToUser;

export type ReviewReservation = {
  id: string;
  buyr_id: string;
  findr_id: string;
  proposal_id?: string | null;
};

/** État de la vente juste avant le changement de statut. */
export type PreviousSaleState = {
  payment_status?: string | null;
  tracking_review_notified_at?: string | null;
};

export const reviewLink = (reservationId: string) => `/transaction/${reservationId}?avis=1`;

/**
 * Les avis s'ouvrent quand la réception vient d'être enregistrée, pas à chaque nouvel essai de versement :
 * une vente déjà terminée, ou déjà en revue après réception, ne rouvre rien.
 * Une vente en revue de suivi (avant réception) s'ouvre à sa libération.
 */
export function isNewReceipt(previous?: PreviousSaleState | null): boolean {
  const status = previous?.payment_status;
  if (status === "termine") return false;
  if (status === "versement_en_revue" && !previous?.tracking_review_notified_at) return false;
  return true;
}

async function itemTitle(admin: Admin, proposalId?: string | null): Promise<string | undefined> {
  if (!proposalId) return undefined;
  const { data } = await admin.from("proposals").select("title").eq("id", proposalId).maybeSingle();
  return data?.title ?? undefined;
}

export const reviewInviteMessage = (title?: string) =>
  `Ta vente${title ? ` « ${title} »` : ""} est terminée. Tu as 3 jours pour laisser ton avis.`;
export const reviewReminderMessage = (title?: string) =>
  `Il te reste 24 h pour donner ton avis${title ? ` sur « ${title} »` : ""}.`;

/**
 * Ouvre la fenêtre d'avis d'une vente, une seule fois, jamais en cas de litige.
 * Ne lève jamais d'exception : un échec ne doit pas interrompre le versement.
 */
export async function openReviews(
  admin: Admin,
  reservation: ReviewReservation,
  previous?: PreviousSaleState | null,
  send: SendEmail = sendEmailToUser,
): Promise<boolean> {
  try {
    if (!isNewReceipt(previous)) return false;
    const { data: opened, error } = await admin
      .from("reservations")
      .update({ reviews_opened_at: new Date().toISOString() })
      .eq("id", reservation.id)
      .is("reviews_opened_at", null)
      .eq("dispute_open", false)
      .is("dispute_status", null)
      .select("id, buyr_id, findr_id, proposal_id")
      .maybeSingle();
    if (error) {
      console.error("openReviews: ouverture impossible", reservation.id, error.message);
      return false;
    }
    if (!opened) return false;

    const title = await itemTitle(admin, opened.proposal_id);
    const people = [opened.buyr_id, opened.findr_id];
    const { error: notifError } = await admin.from("notifications").insert(
      people.map((user_id: string) => ({
        user_id,
        type: "review_invite",
        title: "Laisse ton avis",
        message: reviewInviteMessage(title),
        link: reviewLink(opened.id),
      })),
    );
    if (notifError) console.error("openReviews: notification impossible", opened.id, notifError.message);
    for (const userId of people) {
      await send(admin, userId, "review_invite", { reservationId: opened.id, itemTitle: title });
    }
    return true;
  } catch (e) {
    console.error("openReviews: erreur", reservation?.id, (e as Error).message);
    return false;
  }
}

/** Tâche horaire : une relance à 48 h, puis les avis automatiques et la publication à 72 h. */
export async function runReviewDeadlines(
  admin: Admin,
  now: number = Date.now(),
  send: SendEmail = sendEmailToUser,
): Promise<{ reminded: number; closed: number }> {
  const reminderLimit = new Date(now - REVIEW_REMINDER_HOURS * HOUR).toISOString();
  const windowLimit = new Date(now - REVIEW_WINDOW_HOURS * HOUR).toISOString();
  let reminded = 0;
  let closed = 0;

  // 1. Relance unique, uniquement tant que la fenêtre est ouverte et sans litige.
  const { data: toRemind, error: remindError } = await admin
    .from("reservations")
    .select("id, buyr_id, findr_id, proposal_id")
    .lte("reviews_opened_at", reminderLimit)
    .gt("reviews_opened_at", windowLimit)
    .is("reviews_reminded_at", null)
    .is("reviews_closed_at", null)
    .eq("dispute_open", false)
    .is("dispute_status", null)
    .order("reviews_opened_at", { ascending: true })
    .limit(BATCH);
  if (remindError) throw remindError;

  for (const r of toRemind ?? []) {
    try {
      // La marque est posée avant l'envoi : deux passages simultanés ne relancent qu'une fois.
      const { data: claimed } = await admin
        .from("reservations")
        .update({ reviews_reminded_at: new Date(now).toISOString() })
        .eq("id", r.id)
        .is("reviews_reminded_at", null)
        .is("reviews_closed_at", null)
        .select("id")
        .maybeSingle();
      if (!claimed) continue;

      const { data: given } = await admin.from("evaluations").select("from_user_id").eq("reservation_id", r.id);
      const done = new Set((given ?? []).map((e: { from_user_id: string }) => e.from_user_id));
      const pending = [r.buyr_id, r.findr_id].filter((id: string) => !done.has(id));
      if (!pending.length) continue;

      const title = await itemTitle(admin, r.proposal_id);
      await admin.from("notifications").insert(
        pending.map((user_id: string) => ({
          user_id,
          type: "review_reminder",
          title: "Plus que 24 h pour laisser ton avis",
          message: reviewReminderMessage(title),
          link: reviewLink(r.id),
        })),
      );
      for (const userId of pending) {
        await send(admin, userId, "review_reminder", { reservationId: r.id, itemTitle: title });
      }
      reminded++;
    } catch (e) {
      console.error("review-deadlines: relance impossible", r.id, (e as Error).message);
    }
  }

  // 2. Fin des 72 h : la fonction SQL pose les avis automatiques et publie, ou ne fait rien en cas de litige.
  const { data: toClose, error: closeError } = await admin
    .from("reservations")
    .select("id")
    .lte("reviews_opened_at", windowLimit)
    .is("reviews_closed_at", null)
    .eq("dispute_open", false)
    .is("dispute_status", null)
    .order("reviews_opened_at", { ascending: true })
    .limit(BATCH);
  if (closeError) throw closeError;

  for (const r of toClose ?? []) {
    const { data: outcome, error } = await admin.rpc("close_review_window", { p_reservation_id: r.id });
    if (error) {
      console.error("review-deadlines: clôture impossible", r.id, error.message);
      continue;
    }
    if (outcome === "closed") closed++;
  }

  return { reminded, closed };
}
