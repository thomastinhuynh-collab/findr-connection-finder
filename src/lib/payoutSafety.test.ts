import { describe, expect, it, vi } from "vitest";
vi.mock("../../supabase/functions/_shared/brevo.ts", () => ({ sendEmailToUser: vi.fn() }));
vi.mock("../../supabase/functions/_shared/reviews.ts", () => ({ openReviews: vi.fn() }));
const payoutModule = "../../supabase/functions/_shared/payout";

function setup(options: { status?: string; debt?: number; failTransfer?: boolean; failCompletionOnce?: boolean; finishBeforeTransfer?: boolean } = {}) {
  let status = options.status ?? "expedie";
  let failCompletion = options.failCompletionOnce;
  const writes: { table: string; payload: any }[] = [];
  const reservation = { id: "r-test", findr_id: "f-test", buyr_id: "b-test", proposal_id: "p-test", findr_payout_amount: 48, stripe_payment_intent_id: "pi-test" };
  const admin = { from: vi.fn((table: string) => {
    let payload: any;
    let conditional = false;
    let columns = "";
    const q: any = {
      select: vi.fn((value: string) => { columns = value; return q; }), eq: vi.fn(() => q),
      not: vi.fn(() => { conditional = true; return q; }),
      update: vi.fn((value: any) => { payload = value; return q; }),
      insert: vi.fn((value: any) => { writes.push({ table, payload: value }); return Promise.resolve({ error: null }); }),
      maybeSingle: vi.fn(async () => {
        if (table === "profiles") {
          if (options.finishBeforeTransfer) status = "termine";
          return { data: { stripe_account_id: "acct-test", negative_balance: options.debt ?? 0, payout_hold: false }, error: null };
        }
        if (table === "proposals") return { data: { title: "Objet" }, error: null };
        if (payload) {
          if (failCompletion) { failCompletion = false; return { data: null, error: new Error("database unavailable") }; }
          if (conditional && ["termine", "annule", "rembourse"].includes(status)) return { data: null, error: null };
          status = payload.payment_status;
          writes.push({ table, payload });
          return { data: { id: reservation.id }, error: null };
        }
        return { data: { payment_status: status, tracking_recognized: true, tracking_review_notified_at: null, shipped_at: "2026-12-01", delivered_at: "2026-12-02" }, error: null };
      }),
      then: (resolve: any) => { writes.push({ table, payload }); return Promise.resolve({ error: null }).then(resolve); },
    };
    return q;
  }) };
  const transfers = new Map<string, string>();
  const stripe = {
    paymentIntents: { retrieve: vi.fn(async () => ({ latest_charge: "ch-test" })) },
    transfers: { create: vi.fn(async (_payload: any, request: { idempotencyKey: string }) => {
      if (options.failTransfer) throw new Error("Stripe unavailable");
      if (!transfers.has(request.idempotencyKey)) transfers.set(request.idempotencyKey, "tr-test");
      return { id: transfers.get(request.idempotencyKey) };
    }) },
  };
  return { admin, stripe, reservation, writes, transfers, getStatus: () => status };
}
describe("payout retry and concurrency safety", () => {
  it.each([false, true])("never transfers an already completed sale, auto=%s", async auto => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup({ status: "termine" });
    expect(await releaseFundsForReservation(state.admin, state.stripe as never, state.reservation, auto)).toMatchObject({ ok: false });
    expect(state.stripe.transfers.create).not.toHaveBeenCalled();
    expect(state.writes).toEqual([]);
  });
  it("checks completion again immediately before Stripe", async () => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup({ finishBeforeTransfer: true });
    await releaseFundsForReservation(state.admin, state.stripe as never, state.reservation);
    expect(state.stripe.transfers.create).not.toHaveBeenCalled();
  });
  it("uses stable idempotency and records completion only after Stripe succeeds", async () => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup();
    expect(await releaseFundsForReservation(state.admin, state.stripe as never, state.reservation)).toMatchObject({ ok: true, transferId: "tr-test" });
    expect(state.stripe.transfers.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 4800, destination: "acct-test" }), { idempotencyKey: "payout_r-test" });
    expect(state.getStatus()).toBe("termine");
  });
  it("simultaneous manual and automatic callers share one transfer and bookkeeping", async () => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup({ debt: 8 });
    const results = await Promise.all([false, true].map(auto => releaseFundsForReservation(state.admin, state.stripe as never, state.reservation, auto)));
    expect(results.filter(result => result.ok)).toHaveLength(1);
    expect(state.transfers.size).toBe(1);
    expect(state.stripe.transfers.create.mock.calls[0][0]).toEqual(state.stripe.transfers.create.mock.calls[1][0]);
    expect(state.writes.filter(write => write.table === "transactions")).toHaveLength(1);
    expect(state.writes.filter(write => write.table === "findr_debits")).toHaveLength(1);
    expect(state.writes.find(write => write.table === "profiles")?.payload).toEqual({ negative_balance: 0 });
  });
  it("never marks completion on a failed transfer", async () => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup({ failTransfer: true });
    await expect(releaseFundsForReservation(state.admin, state.stripe as never, state.reservation)).rejects.toThrow("Stripe unavailable");
    expect(state.getStatus()).toBe("expedie"); expect(state.writes).toEqual([]);
  });
  it("retry after Stripe succeeds but completion fails reuses the transfer", async () => {
    const { releaseFundsForReservation } = await import(/* @vite-ignore */ payoutModule);
    const state = setup({ failCompletionOnce: true });
    await expect(releaseFundsForReservation(state.admin, state.stripe as never, state.reservation)).rejects.toThrow("database unavailable");
    expect(state.getStatus()).toBe("expedie");
    expect(await releaseFundsForReservation(state.admin, state.stripe as never, state.reservation)).toMatchObject({ ok: true });
    expect(state.transfers.size).toBe(1);
    expect(state.writes.filter(write => write.table === "transactions")).toHaveLength(1);
  });
});
