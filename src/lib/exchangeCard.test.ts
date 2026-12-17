import { describe, it, expect } from "vitest";
import { exchangeCardState, proposalSentUrl, type CardReservation } from "./exchangeCard";

const prop = (o: Partial<{ id: string; status: string; proposed_price: number; created_at: string }> = {}) =>
  ({ id: "p1", status: "pending", proposed_price: 190, created_at: "2026-11-20T10:00:00Z", ...o });
const sale = (o: Partial<CardReservation> = {}): CardReservation =>
  ({ id: "r1", status: "approved", payment_status: "paye_attente_etiquette", object_price: 190, findr_payout_amount: 182.4, created_at: "2026-11-21T10:00:00Z", ...o });

describe("carte épinglée", () => {
  it("findr, proposition en attente : Modifier ma proposition", () => {
    const c = exchangeCardState({ iAmBuyr: false, searchId: "s", proposals: [prop()], reservations: [] })!;
    expect(c.kind).toBe("proposition");
    expect(c.action).toEqual({ key: "editProposal", href: "/modifier-proposition/p1" });
  });
  it("buyr, proposition reçue : Voir la proposition ; acceptée non payée : Payer", () => {
    expect(exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [prop()], reservations: [] })!.action).toEqual({ key: "viewProposal", href: "/recherche/s" });
    expect(exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [prop({ status: "accepted_pending" })], reservations: [] })!.action).toEqual({ key: "pay", href: "/recherche/s?payer=p1" });
  });
  it("vente : étape N sur 5, montant net enregistré côté findr, étiquette côté buyr", () => {
    const buyr = exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [prop({ status: "accepted_pending" })], reservations: [sale()] })!;
    expect(buyr.kind).toBe("vente");
    expect(buyr.step).toMatchObject({ index: 2, total: 5, key: "label" });
    expect(buyr.action).toEqual({ key: "provideLabel", href: "/transaction/r1" });
    expect(buyr.payout).toBeNull();
    const findr = exchangeCardState({ iAmBuyr: false, searchId: "s", proposals: [prop()], reservations: [sale()] })!;
    expect(findr.payout).toBe(182.4);
    expect(findr.action!.key).toBe("viewSale");
  });
  it("réception à confirmer, sauf litige ; étiquette disponible pour le findr", () => {
    expect(exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [], reservations: [sale({ payment_status: "expedie", label_provided_at: "x", shipped_at: "x" })] })!.action!.key).toBe("confirmReceipt");
    expect(exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [], reservations: [sale({ payment_status: "livre", dispute_open: true })] })!.action!.key).toBe("viewSale");
    expect(exchangeCardState({ iAmBuyr: false, searchId: "s", proposals: [], reservations: [sale({ payment_status: "paye_en_attente_reception", label_provided_at: "x" })] })!.action!.key).toBe("viewLabel");
  });
  it("série de propositions : la plus récente et le lien Voir les propositions", () => {
    const c = exchangeCardState({ iAmBuyr: false, searchId: "s", proposals: [prop(), prop({ id: "p2", proposed_price: 150, created_at: "2026-11-22T10:00:00Z" })], reservations: [] })!;
    expect(c.price).toBe(150);
    expect(c.multipleProposals).toBe(true);
  });
  it("nouvelle proposition après une vente annulée", () => {
    const c = exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [prop({ id: "p2", created_at: "2026-11-23T10:00:00Z" })], reservations: [sale({ payment_status: "annule" })] })!;
    expect(c.kind).toBe("proposition");
  });
  it("réservation en cours : réservée jusqu'à, sans action", () => {
    const c = exchangeCardState({ iAmBuyr: true, searchId: "s", proposals: [], now: Date.parse("2026-11-20T00:00:00Z"),
      reservations: [{ id: "r", status: "approved", payment_status: null, expires_at: "2026-11-27T00:00:00Z", created_at: "2026-11-19T00:00:00Z" }] })!;
    expect(c).toMatchObject({ kind: "reservation", reservedUntil: "2026-11-27T00:00:00Z", action: null });
  });
  it("lien après envoi d'une proposition", () => {
    expect(proposalSentUrl("s", "b")).toBe("/messagerie/s?with=b&proposition=envoyee");
  });
});

describe("suivi du colis dans la conversation", () => {
  const base = { searchId: "s", proposals: [] };
  it("pas de numéro de suivi : pas de carte", () => {
    expect(exchangeCardState({ ...base, iAmBuyr: true, reservations: [sale()] })!.tracking).toBeNull();
  });
  it("numéro de l'étiquette : carte visible pour buyr et findr", () => {
    const r = sale({ payment_status: "paye_en_attente_reception", label_tracking_number: "6A123", label_carrier: "Colissimo" });
    for (const iAmBuyr of [true, false])
      expect(exchangeCardState({ ...base, iAmBuyr, reservations: [r] })!.tracking).toEqual({ reservationId: "r1", carrier: "Colissimo", trackingNumber: "6A123" });
  });
  it("vente annulée : pas de suivi", () => {
    expect(exchangeCardState({ ...base, iAmBuyr: true, reservations: [sale({ payment_status: "annule", tracking_number: "X1" })] })!.tracking).toBeNull();
  });
  it("sans vente : pas de carte épinglée de vente ni de suivi", () => {
    const c = exchangeCardState({ ...base, iAmBuyr: true, proposals: [prop()], reservations: [] })!;
    expect(c.kind).toBe("proposition");
    expect(c.tracking).toBeUndefined();
  });
  it("livré : buyr confirme la réception, findr attend la confirmation", () => {
    const r = sale({ payment_status: "livre", tracking_number: "X1", shipped_at: "x", delivered_at: "x", label_provided_at: "x" });
    expect(exchangeCardState({ ...base, iAmBuyr: true, reservations: [r] })!.action!.key).toBe("confirmReceipt");
    const f = exchangeCardState({ ...base, iAmBuyr: false, reservations: [r] })!;
    expect(f.awaitingReceipt).toBe(true);
    expect(exchangeCardState({ ...base, iAmBuyr: true, reservations: [r] })!.awaitingReceipt).toBe(false);
  });
});

describe("proposition refusée", () => {
  const rejected = { id: "p1", status: "rejected", proposed_price: 750, created_at: "2026-12-17T13:05:00Z" };
  it("findr : statut refusé et « Faire une nouvelle proposition » tant que la recherche est ouverte", () => {
    const c = exchangeCardState({ iAmBuyr: false, searchId: "s", searchOpen: true, proposals: [rejected], reservations: [] })!;
    expect(c.rejected).toBe(true);
    expect(c.action).toEqual({ key: "newProposal", href: "/proposition/s" });
    expect(c.withdrawableId ?? null).toBeNull();
  });
  it("recherche fermée ou côté buyr : aucun bouton", () => {
    expect(exchangeCardState({ iAmBuyr: false, searchId: "s", searchOpen: false, proposals: [rejected], reservations: [] })!.action).toBeNull();
    const buyr = exchangeCardState({ iAmBuyr: true, searchId: "s", searchOpen: true, proposals: [rejected], reservations: [] })!;
    expect(buyr.rejected).toBe(true);
    expect(buyr.action).toBeNull();
  });
});
