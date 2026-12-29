import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_PROFILE_NAME,
  CHECKOUT_SESSION_LIFETIME_HOURS,
  EXPORT_COLUMNS,
  EXPORT_RATE_LIMIT_HOURS,
  PENDING_PAYMENT_STATUS,
  anonymizedProfileFields,
  deletionBlockReason,
  exportNotificationLink,
  exportRateLimitError,
  exportRetryAfterHours,
  isBlockingPendingPayment,
  isUnfinishedSale,
  isOpenDispute,
  searchIdsToDelete,
  shouldAnonymizeProfile,
} from "../../supabase/functions/_shared/accountData";

const HOUR = 3600_000;

describe("vente non terminée", () => {
  it("une réservation sans paiement n'est pas une vente", () => {
    expect(isUnfinishedSale(null)).toBe(false);
    expect(isUnfinishedSale(undefined)).toBe(false);
    expect(isUnfinishedSale("")).toBe(false);
  });
  it("termine et annule closent la vente, tout le reste la laisse en cours", () => {
    expect(isUnfinishedSale("termine")).toBe(false);
    expect(isUnfinishedSale("annule")).toBe(false);
    for (const s of ["paye_attente_etiquette", "paye_en_attente_reception", "etiquette_refusee", "expedie", "livre", "versement_en_revue"]) {
      expect(isUnfinishedSale(s)).toBe(true);
    }
  });
  it("une caisse ouverte n'est pas une vente : rien n'est encore encaissé", () => {
    expect(PENDING_PAYMENT_STATUS).toBe("en_attente_paiement");
    expect(isUnfinishedSale("en_attente_paiement")).toBe(false);
  });
});

describe("caisse ouverte", () => {
  const now = Date.parse("2026-12-28T12:00:00.000Z");
  it("une caisse de moins de 24 h peut encore être payée, une caisse morte non", () => {
    expect(CHECKOUT_SESSION_LIFETIME_HOURS).toBe(24);
    expect(isBlockingPendingPayment("en_attente_paiement", new Date(now - HOUR).toISOString(), now)).toBe(true);
    expect(isBlockingPendingPayment("en_attente_paiement", new Date(now - 25 * HOUR).toISOString(), now)).toBe(false);
    expect(isBlockingPendingPayment("expedie", new Date(now - HOUR).toISOString(), now)).toBe(false);
    expect(isBlockingPendingPayment("en_attente_paiement", null, now)).toBe(true);
  });
  it("le motif « checkout » arrive après la vente et après la réclamation", () => {
    const fresh = { payment_status: "en_attente_paiement", updated_at: new Date(now - HOUR).toISOString() };
    const dead = { payment_status: "en_attente_paiement", updated_at: new Date(now - 25 * HOUR).toISOString() };
    expect(deletionBlockReason([fresh], now)).toBe("checkout");
    expect(deletionBlockReason([dead], now)).toBeNull();
    expect(deletionBlockReason([fresh, { payment_status: "expedie" }], now)).toBe("sale");
    expect(deletionBlockReason([fresh, { payment_status: "termine", dispute_open: true }], now)).toBe("dispute");
  });
});

describe("réclamation ouverte", () => {
  it("un litige signalé est ouvert", () => {
    expect(isOpenDispute({ dispute_open: true, dispute_status: null })).toBe(true);
  });
  it("un statut de litige non clos est ouvert, un statut clos ne l'est pas", () => {
    expect(isOpenDispute({ dispute_open: false, dispute_status: "ouvert" })).toBe(true);
    expect(isOpenDispute({ dispute_open: false, dispute_status: "resolu" })).toBe(false);
    expect(isOpenDispute({ dispute_open: false, dispute_status: null })).toBe(false);
  });
});

describe("refus de suppression du compte", () => {
  it("une vente en cours bloque, et passe avant la réclamation", () => {
    expect(deletionBlockReason([{ payment_status: "expedie" }])).toBe("sale");
    expect(deletionBlockReason([{ payment_status: "expedie" }, { dispute_open: true }])).toBe("sale");
  });
  it("une réclamation ouverte bloque sans vente en cours", () => {
    expect(deletionBlockReason([{ payment_status: "termine", dispute_open: true }])).toBe("dispute");
  });
  it("rien ne bloque quand tout est clos", () => {
    expect(deletionBlockReason([{ payment_status: "termine" }, { payment_status: "annule" }, { payment_status: null }])).toBeNull();
    expect(deletionBlockReason([])).toBeNull();
  });
});

describe("profil après départ", () => {
  it("anonymisé quand une vente terminée ou un avis impose de garder la trace", () => {
    expect(shouldAnonymizeProfile({ finishedSales: 1, reviews: 0 })).toBe(true);
    expect(shouldAnonymizeProfile({ finishedSales: 0, reviews: 3 })).toBe(true);
    expect(shouldAnonymizeProfile({ finishedSales: 0, reviews: 0 })).toBe(false);
  });
  it("les champs personnels sont vidés, les références Stripe ne sont pas touchées", () => {
    const fields = anonymizedProfileFields();
    expect(fields.full_name).toBe(ANONYMOUS_PROFILE_NAME);
    expect(fields.avatar_url).toBeNull();
    expect(fields.bio).toBeNull();
    expect(fields.ship_from_phone).toBeNull();
    expect(fields.ship_from_email).toBeNull();
    expect("stripe_account_id" in fields).toBe(false);
    expect("negative_balance" in fields).toBe(false);
  });
});

describe("limite d'export", () => {
  it("une exportation par 24 h", () => {
    const now = Date.parse("2026-12-28T12:00:00.000Z");
    expect(exportRateLimitError(new Date(now - HOUR).toISOString(), now)).toBe("export_rate_limited");
    expect(exportRateLimitError(new Date(now - 23 * HOUR).toISOString(), now)).toBe("export_rate_limited");
    expect(exportRateLimitError(new Date(now - 25 * HOUR).toISOString(), now)).toBeNull();
    expect(exportRateLimitError(null, now)).toBeNull();
    expect(EXPORT_RATE_LIMIT_HOURS).toBe(24);
  });
  it("le délai restant est indiqué en heures entières", () => {
    const now = Date.parse("2026-12-28T12:00:00.000Z");
    expect(exportRetryAfterHours(new Date(now - HOUR).toISOString(), now)).toBe(23);
    expect(exportRetryAfterHours(new Date(now - 25 * HOUR).toISOString(), now)).toBe(0);
    expect(exportRetryAfterHours(null, now)).toBe(0);
  });
});

describe("contenu de l'export", () => {
  it("aucun identifiant Stripe ni adresse de l'autre partie", () => {
    const banned = ["stripe_account_id", "stripe_payment_intent_id", "stripe_transfer_id", "delivery_address", "delivery_relay_point", "ship_from"];
    for (const [table, columns] of Object.entries(EXPORT_COLUMNS)) {
      for (const b of banned) expect(columns, `${table}.${b}`).not.toContain(b);
    }
  });
  it("les marqueurs de recouvrement ne sont pas exportés", () => {
    expect(EXPORT_COLUMNS.profile).not.toContain("negative_balance");
    expect(EXPORT_COLUMNS.profile).not.toContain("payout_hold");
  });
  it("une alerte exportée porte sa catégorie et sa sous-catégorie", () => {
    expect(EXPORT_COLUMNS.keyword_alerts).toEqual(["id", "keyword", "category", "subcategory", "created_at"]);
  });
  it("chaque catégorie attendue est présente", () => {
    expect(Object.keys(EXPORT_COLUMNS).sort()).toEqual(
      ["evaluations", "favorites", "keyword_alerts", "messages", "notifications", "profile", "proposals", "reservations", "searches"].sort(),
    );
  });
});

describe("liens de notification dans l'export", () => {
  it("le paramètre with est retiré, il ne reste que le chemin de la page", () => {
    expect(exportNotificationLink("/messagerie/2a5a8fec?with=ba7d0f86")).toBe("/messagerie/2a5a8fec");
    expect(exportNotificationLink("/messagerie/2a5a8fec?with=ba7d0f86&proposition=envoyee")).toBe("/messagerie/2a5a8fec?proposition=envoyee");
  });
  it("les liens qui ne nomment personne sont rendus tels quels", () => {
    expect(exportNotificationLink("/transaction/a72f596e")).toBe("/transaction/a72f596e");
    expect(exportNotificationLink("/transaction/a72f596e?avis=1")).toBe("/transaction/a72f596e?avis=1");
    expect(exportNotificationLink("/messagerie")).toBe("/messagerie");
    expect(exportNotificationLink(null)).toBeNull();
  });
});

describe("recherches supprimées", () => {
  it("seules les recherches sans trace partent", () => {
    expect(searchIdsToDelete(["a", "b", "c"], ["b"])).toEqual(["a", "c"]);
    expect(searchIdsToDelete(["a"], [])).toEqual(["a"]);
    expect(searchIdsToDelete([], ["a"])).toEqual([]);
  });
});
