import { describe, expect, it } from "vitest";
import {
  findRetainedProposal,
  formatPaidAmount,
  purchaseCta,
  purchaseProgress,
  shortPublicName,
} from "./purchaseProgress";

const accepted = { status: "accepted_pending" };
const shipFrom = {
  first_name: "Léa", last_name: "Martin", street: "1 rue de Paris", postal_code: "75001", city: "Paris",
  phone: "0612345678", email: "lea@example.com",
};

describe("purchaseProgress", () => {
  it.each([
    ["paye_attente_etiquette", 1],
    ["etiquette_refusee", 1],
    ["paye_en_attente_reception", 2],
    ["expedie", 2],
    ["livre", 3],
    ["versement_en_revue", 3],
  ])("%s : achetée, étape %i en cours", (payment_status, step) => {
    expect(purchaseProgress(accepted, { payment_status })).toEqual({ purchased: true, step, allDone: false, dispute: false });
  });

  it("termine : les 4 étapes sont cochées", () => {
    expect(purchaseProgress(accepted, { payment_status: "termine" })).toEqual({ purchased: true, step: 3, allDone: true, dispute: false });
  });

  it("proposition completed : terminée quel que soit le paiement", () => {
    expect(purchaseProgress({ status: "completed" }, null)).toMatchObject({ purchased: true, allDone: true });
    expect(purchaseProgress({ status: "completed" }, { payment_status: "expedie" })).toMatchObject({ purchased: true, allDone: true });
  });

  it.each([null, undefined, "", "en_attente_paiement", "annule", "rembourse", "inconnu"])(
    "paiement %s : pas achetée, la fiche reste comme avant",
    (payment_status) => {
      expect(purchaseProgress(accepted, { payment_status })).toEqual({ purchased: false, step: 0, allDone: false, dispute: false });
    },
  );

  it("sans proposition retenue : pas achetée", () => {
    expect(purchaseProgress(null, { payment_status: "expedie" }).purchased).toBe(false);
    expect(purchaseProgress({ status: "pending" }, { payment_status: "expedie" }).purchased).toBe(false);
    expect(purchaseProgress({ status: "rejected" }, { payment_status: "termine" }).purchased).toBe(false);
    expect(purchaseProgress(accepted, null).purchased).toBe(false);
  });

  it("litige ouvert : signalé, sans changer l'étape", () => {
    expect(purchaseProgress(accepted, { payment_status: "livre", dispute_status: "ouvert" })).toEqual({ purchased: true, step: 3, allDone: false, dispute: true });
    expect(purchaseProgress(accepted, { payment_status: "livre", dispute_status: "resolu" }).dispute).toBe(false);
  });

  it("retient la proposition acceptée ou terminée", () => {
    expect(findRetainedProposal([{ status: "pending" }, { status: "rejected" }])).toBeUndefined();
    expect(findRetainedProposal([{ status: "pending" }, { status: "completed" }])).toEqual({ status: "completed" });
  });
});

describe("purchaseCta", () => {
  const cta = (payment: Record<string, unknown>) =>
    purchaseCta(purchaseProgress(accepted, payment as never), { id: "r1", ...payment } as never);

  it("étape étiquette : fournir l'étiquette seulement quand le buyr peut agir", () => {
    expect(cta({ payment_status: "paye_attente_etiquette", ship_from: shipFrom })).toBe("provideLabel");
    expect(cta({ payment_status: "etiquette_refusee" })).toBe("provideLabel");
    expect(cta({ payment_status: "paye_attente_etiquette", ship_from: null })).toBeNull();
  });

  it("en route : suivre le colis une fois expédié", () => {
    expect(cta({ payment_status: "paye_en_attente_reception" })).toBeNull();
    expect(cta({ payment_status: "expedie" })).toBe("trackParcel");
  });

  it("reçue : confirmer la réception, jamais pendant la revue ni après la fin", () => {
    expect(cta({ payment_status: "livre" })).toBe("confirmReceipt");
    expect(cta({ payment_status: "versement_en_revue" })).toBeNull();
    expect(cta({ payment_status: "termine" })).toBeNull();
  });

  it("litige ouvert : aucune action", () => {
    expect(cta({ payment_status: "livre", dispute_status: "ouvert" })).toBeNull();
    expect(cta({ payment_status: "expedie", dispute_status: "ouvert" })).toBeNull();
  });
});

describe("affichage", () => {
  it("nom « Prénom N. »", () => {
    expect(shortPublicName("Olga Petrova")).toBe("Olga P.");
    expect(shortPublicName("  Jean  de la Fontaine ")).toBe("Jean F.");
    expect(shortPublicName("Olga")).toBe("Olga");
    expect(shortPublicName(null)).toBe("");
  });

  it("montant avec espace fine insécable avant €", () => {
    expect(formatPaidAmount(120)).toBe("120\u202f€");
    expect(formatPaidAmount(52.5)).toBe("52,50\u202f€");
    expect(formatPaidAmount(52.5, "en")).toBe("52.50\u202f€");
  });
});
