// « Mes commandes » : classement des ventes payées (achats et ventes) et filtres de la page /commandes.
import { PAID_STATUSES } from "./saleSteps";
import { netAmount } from "./findrProposalRows";

export type OrderSide = "achats" | "ventes";
export type OrderFilter = "toutes" | "en_cours" | "finalisees" | "annulees";
export type OrderState = "ongoing" | "done" | "cancelled";

export const ORDER_SIDES: OrderSide[] = ["achats", "ventes"];
export const ORDER_FILTERS: OrderFilter[] = ["toutes", "en_cours", "finalisees", "annulees"];
/** Statuts de paiement qui font d'une réservation une commande. */
export const ORDER_STATUSES = [...PAID_STATUSES, "annule"];

const STATE_OF_FILTER: Record<Exclude<OrderFilter, "toutes">, OrderState> = {
  en_cours: "ongoing", finalisees: "done", annulees: "cancelled",
};

export interface OrderRow {
  id: string; buyr_id: string; findr_id: string; payment_status: string | null; updated_at: string;
  object_price?: number | null; findr_fee?: number | null; total_buyr_amount?: number | null;
}

/** État d'une commande ; null quand la réservation n'a jamais été payée (ce n'est pas une commande). */
export const orderState = (paymentStatus: string | null | undefined): OrderState | null => {
  if (paymentStatus === "termine") return "done";
  if (paymentStatus === "annule") return "cancelled";
  return paymentStatus && PAID_STATUSES.includes(paymentStatus) ? "ongoing" : null;
};

export const parseOrderSide = (v: string | null | undefined): OrderSide =>
  ORDER_SIDES.includes(v as OrderSide) ? (v as OrderSide) : "achats";
export const parseOrderFilter = (v: string | null | undefined): OrderFilter =>
  ORDER_FILTERS.includes(v as OrderFilter) ? (v as OrderFilter) : "toutes";

/** Commandes d'un côté (achats = je suis le buyr, ventes = je suis le findr), filtrées, les plus récentes d'abord. */
export const filterOrders = <T extends OrderRow>(rows: T[], userId: string, side: OrderSide, filter: OrderFilter): T[] =>
  rows
    .filter((r) => (side === "achats" ? r.buyr_id : r.findr_id) === userId)
    .filter((r) => {
      const state = orderState(r.payment_status);
      return state !== null && (filter === "toutes" || state === STATE_OF_FILTER[filter]);
    })
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

/** Montant enregistré sur la vente : total payé par le buyr, ou montant que reçoit le findr (jamais recalculé). */
export const orderAmount = (r: OrderRow, side: OrderSide): number | null =>
  side === "achats" ? (r.total_buyr_amount ?? null) : netAmount(r.object_price, r.findr_fee);
