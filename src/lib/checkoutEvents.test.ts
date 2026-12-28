import { describe, expect, it, vi } from "vitest";
import { handleCheckoutExpired, handleChargeRefunded } from "../../supabase/functions/_shared/checkoutEvents";
function setup(reservation: any, claimed = true) {
  const writes: any[] = [];
  const admin = { from: vi.fn((table: string) => {
    let updating = false;
    const q: any = { select: vi.fn(() => q), eq: vi.fn(() => q), or: vi.fn(() => q), not: vi.fn(() => q),
      update: vi.fn((payload: any) => { updating = true; writes.push({ table, payload }); return q; }),
      insert: vi.fn((payload: any) => { writes.push({ table, payload }); return Promise.resolve({ error: null }); }),
      maybeSingle: vi.fn(async () => ({ data: updating ? (claimed ? { id: "r1" } : null) : reservation, error: null })),
      then: (resolve: any) => Promise.resolve({ error: null }).then(resolve) };
    return q;
  }) };
  return { admin, writes };
}
const charge = { id: "ch_test", payment_intent: "pi_test", refunded: true, amount: 5000, amount_refunded: 5000 };
const sale = { id: "r1", buyr_id: "b", findr_id: "f", proposal_id: "p", status: "approved", payment_status: "expedie" };
describe("additional signed Stripe webhook events", () => {
  it.each(["en_attente_paiement", "expedie", "termine"])("expiration never downgrades %s or changes a proposal", async status => {
    const { admin, writes } = setup({ payment_status: status });
    await handleCheckoutExpired(admin, { id: "cs_test", metadata: { reservation_id: "r1" } });
    expect(writes).toEqual([]);
  });
  it("records full refund cancellation and notifies both participants", async () => {
    const { admin, writes } = setup(sale);
    await handleChargeRefunded(admin, charge);
    expect(writes[0]).toMatchObject({ table: "reservations", payload: { status: "annule", payment_status: "annule" } });
    expect(writes[1]).toMatchObject({ table: "proposals", payload: { status: "cancelled" } });
    expect(writes[2].payload.map((n: any) => [n.user_id, n.link])).toEqual([["b", "/transaction/r1"], ["f", "/transaction/r1"]]);
  });
  it.each(["annule", "rembourse"])("does not notify twice when already %s", async status => {
    const { admin, writes } = setup({ ...sale, payment_status: status });
    await handleChargeRefunded(admin, charge); expect(writes).toEqual([]);
  });
  it("does not cancel partial refunds", async () => {
    const { admin, writes } = setup(sale);
    await handleChargeRefunded(admin, { ...charge, refunded: false, amount_refunded: 500 });
    expect(admin.from).not.toHaveBeenCalled(); expect(writes).toEqual([]);
  });
  it("losing concurrent cancellation sends no notifications", async () => {
    const { admin, writes } = setup(sale, false);
    await handleChargeRefunded(admin, charge); expect(writes).toHaveLength(1);
  });
  it("retries on a database read error", async () => {
    const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ error: new Error("read failed") }) };
    await expect(handleChargeRefunded({ from: () => q }, charge)).rejects.toThrow("read failed");
  });
});
