import { describe, it, expect } from "vitest";
import { filterOrders, orderAmount, orderState, parseOrderFilter, parseOrderSide } from "./orders";

const row = (id: string, ps: string | null, o: Partial<{ buyr_id: string; findr_id: string; updated_at: string }> = {}) => ({
  id, buyr_id: "me", findr_id: "other", payment_status: ps, updated_at: "2026-12-01T00:00:00Z",
  object_price: 50, findr_fee: 2, total_buyr_amount: 52.5, ...o,
});

describe("mes commandes", () => {
  it("état : en cours, finalisée, annulée ; une réservation jamais payée n'est pas une commande", () => {
    expect(orderState("expedie")).toBe("ongoing");
    expect(orderState("versement_en_revue")).toBe("ongoing");
    expect(orderState("termine")).toBe("done");
    expect(orderState("annule")).toBe("cancelled");
    expect(orderState(null)).toBeNull();
    expect(orderState("en_attente_paiement")).toBeNull();
  });
  it("achats = je suis le buyr, ventes = je suis le findr", () => {
    const rows = [row("a", "expedie"), row("b", "termine", { buyr_id: "other", findr_id: "me" })];
    expect(filterOrders(rows, "me", "achats", "toutes").map((r) => r.id)).toEqual(["a"]);
    expect(filterOrders(rows, "me", "ventes", "toutes").map((r) => r.id)).toEqual(["b"]);
  });
  it("filtres et ordre du plus récent au plus ancien", () => {
    const rows = [
      row("old", "expedie", { updated_at: "2026-11-01T00:00:00Z" }), row("new", "livre", { updated_at: "2026-12-05T00:00:00Z" }),
      row("done", "termine"), row("cancel", "annule"), row("unpaid", null),
    ];
    expect(filterOrders(rows, "me", "achats", "en_cours").map((r) => r.id)).toEqual(["new", "old"]);
    expect(filterOrders(rows, "me", "achats", "finalisees").map((r) => r.id)).toEqual(["done"]);
    expect(filterOrders(rows, "me", "achats", "annulees").map((r) => r.id)).toEqual(["cancel"]);
    expect(filterOrders(rows, "me", "achats", "toutes")).toHaveLength(4);
  });
  it("montant : 50 € → le buyr a payé 52,50 €, le findr reçoit 48 €", () => {
    expect(orderAmount(row("a", "termine"), "achats")).toBe(52.5);
    expect(orderAmount(row("a", "termine"), "ventes")).toBe(48);
  });
  it("valeurs d'adresse inconnues → achats, toutes", () => {
    expect([parseOrderSide("xyz"), parseOrderSide("ventes"), parseOrderFilter(null), parseOrderFilter("annulees")])
      .toEqual(["achats", "ventes", "toutes", "annulees"]);
  });
});
