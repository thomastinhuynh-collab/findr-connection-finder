// Fiche d'une recherche, vue buyr : la recherche est-elle achetée, et où en est l'achat.
// Règles pures, seule source de l'état « Achetée » (ruban, pastille, bloc « Ton achat », bannière).

import { buyrLabelAction, type BuyrLabelRow } from "./buyrLabelAction";

export interface PurchaseProposal {
  status: string;
}

export interface PurchasePayment extends BuyrLabelRow {
  id: string;
  delivery_type?: string | null;
  total_buyr_amount?: number | null;
  dispute_status?: string | null;
}

export interface PurchaseProgress {
  purchased: boolean;
  /** Étape en cours, de 0 à 3 (voir PURCHASE_STEPS). */
  step: number;
  /** Les 4 étapes sont cochées. */
  allDone: boolean;
  /** Litige ouvert : aucune action proposée. */
  dispute: boolean;
}

/** Étapes de la frise : 0 Payée, 1 Étiquette, 2 En route, 3 Reçue. */
export const PURCHASE_STEPS = ["paid", "label", "transit", "received"] as const;

const STEP_BY_STATUS: Record<string, number> = {
  paye_attente_etiquette: 1,
  etiquette_refusee: 1,
  paye_en_attente_reception: 2,
  expedie: 2,
  livre: 3,
  versement_en_revue: 3,
};

const RETAINED_STATUSES = ["accepted_pending", "completed"];

/** Proposition retenue d'une recherche (acceptée ou terminée), ou undefined. */
export const findRetainedProposal = <T extends PurchaseProposal>(proposals: T[]): T | undefined =>
  proposals.find((p) => RETAINED_STATUSES.includes(p.status));

export const purchaseProgress = (
  proposal?: PurchaseProposal | null,
  payment?: Pick<PurchasePayment, "payment_status" | "dispute_status"> | null,
): PurchaseProgress => {
  const none = { purchased: false, step: 0, allDone: false, dispute: false };
  if (!proposal || !RETAINED_STATUSES.includes(proposal.status)) return none;
  const dispute = payment?.dispute_status === "ouvert";
  const status = payment?.payment_status ?? "";
  if (proposal.status === "completed" || status === "termine") {
    return { purchased: true, step: 3, allDone: true, dispute };
  }
  const step = STEP_BY_STATUS[status];
  if (step === undefined) return none;
  return { purchased: true, step, allDone: false, dispute };
};

export type PurchaseCta = "provideLabel" | "trackParcel" | "confirmReceipt";

/** Action unique du bloc « Ton achat », ou null quand le buyr n'a rien à faire. */
export const purchaseCta = (progress: PurchaseProgress, payment?: PurchasePayment | null): PurchaseCta | null => {
  if (!progress.purchased || progress.allDone || progress.dispute || !payment) return null;
  if (progress.step === 1) {
    const action = buyrLabelAction(payment);
    return action === "provide" || action === "rejected" ? "provideLabel" : null;
  }
  if (progress.step === 2) return payment.payment_status === "expedie" ? "trackParcel" : null;
  // La réception ne se confirme que depuis « livre » à cette étape (versement_en_revue : déjà enregistrée).
  if (progress.step === 3) return payment.payment_status === "livre" ? "confirmReceipt" : null;
  return null;
};

/** « Prénom N. » à partir du nom complet. */
export const shortPublicName = (fullName?: string | null): string => {
  const [first = "", ...rest] = (fullName ?? "").trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
};

/** Montant au format « 120 € » (espace fine insécable avant le symbole). */
export const formatPaidAmount = (amount: number, lang = "fr"): string => {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(".", lang.startsWith("en") ? "." : ",");
  return `${text}\u202f€`;
};
