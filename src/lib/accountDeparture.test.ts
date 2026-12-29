import { describe, expect, it } from "vitest";
import { closeAccountListings, departureRows } from "../../supabase/functions/_shared/accountDeparture";
import { isUnpaidReservation } from "../../supabase/functions/_shared/accountData";

function setup(overrides: Record<string, any[]> = {}, cap = 1000) {
  const tables: Record<string, any[]> = {
    proposals: [{ id: "p", search_id: "s", findr_id: "f", status: "pending" }],
    reservations: [{ id: "r", proposal_id: "p", payment_status: null, status: "approved" }],
    searches: [{ id: "s", user_id: "b", status: "active" }], notifications: [], ...overrides,
  };
  const writes: any[] = [];
  let failure: string | null = null;
  const admin = { from(name: string) {
    const filters: ((row: any) => boolean)[] = [];
    let patch: any = null, start = 0, end = Infinity, single = false;
    const q: any = {
      select: () => q, order: () => q,
      eq: (key: string, value: any) => { filters.push(r => r[key] === value); return q; },
      neq: (key: string, value: any) => { filters.push(r => r[key] !== value); return q; },
      in: (key: string, values: any[]) => { filters.push(r => values.includes(r[key])); return q; },
      or: () => { filters.push(r => isUnpaidReservation(r.payment_status)); return q; },
      range: (a: number, b: number) => { start = a; end = b; return q; },
      update: (p: any) => { patch = p; return q; },
      insert: async (p: any) => { if (failure === name) return { error: new Error("failed") }; writes.push({ name, patch: p }); tables[name].push(p); return { error: null }; },
      maybeSingle: () => { single = true; return q; },
      then: (resolve: any, reject: any) => {
        if (failure === name) return Promise.resolve({ data: null, error: new Error("failed") }).then(resolve, reject);
        let rows = tables[name].filter(r => filters.every(f => f(r))).sort((a,b) => a.id?.localeCompare(b.id));
        if (patch) for (const row of rows) { writes.push({ name, id: row.id, patch }); Object.assign(row, patch); }
        rows = rows.slice(start, Math.min(end + 1, start + cap)).map(r => ({ ...r }));
        return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null }).then(resolve, reject);
      },
    };
    return q;
  } };
  return { admin, tables, writes, fail: (name: string) => { failure = name; } };
}

describe("account departure listings", () => {
  it.each(["pending", "accepted_pending"])("cancels a departing findr's %s proposal and its unpaid reservation", async status => {
    const { admin, tables } = setup({ proposals: [{ id: "p", search_id: "s", findr_id: "f", status }] });
    await closeAccountListings(admin, "f", [], []);
    expect(tables.proposals[0].status).toBe("cancelled");
    expect(tables.reservations[0]).toMatchObject({ status: "cancelled", payment_status: null });
    expect(tables.notifications[0]).toMatchObject({ user_id: "b", message: "La personne a quitté findr, la proposition est annulée.", type: "account_departure_proposal_cancelled" });
  });
  it.each(["paye_attente_etiquette", "expedie", "livre", "termine", "annule"])("never changes a proposal or reservation with recorded payment %s", async payment_status => {
    const { admin, tables, writes } = setup({ reservations: [{ id: "r", proposal_id: "p", status: "approved", payment_status }] });
    await closeAccountListings(admin, "f", [], []);
    expect(tables.proposals[0].status).toBe("pending");
    expect(tables.reservations[0]).toMatchObject({ status: "approved", payment_status });
    expect(writes).toEqual([]);
  });
  it("closes an abandoned unpaid checkout without changing its amounts", async () => {
    const { admin, tables } = setup({ reservations: [{ id: "r", proposal_id: "p", status: "approved", payment_status: "en_attente_paiement", object_price: 50 }] });
    await closeAccountListings(admin, "f", [], []);
    expect(tables.reservations[0]).toMatchObject({ status: "cancelled", payment_status: "en_attente_paiement", object_price: 50 });
  });
  it("withdraws only retained active searches owned by the departing member and notifies their findr", async () => {
    const { admin, tables } = setup({ searches: [
      { id: "s", user_id: "b", status: "active" }, { id: "paused", user_id: "b", status: "paused" },
      { id: "done", user_id: "b", status: "completed" }, { id: "other", user_id: "other", status: "active" },
      { id: "deleted", user_id: "b", status: "active" },
    ] });
    await closeAccountListings(admin, "b", ["s", "paused", "done", "deleted"], ["s", "paused", "done", "other"]);
    expect(tables.searches.map(s => [s.id, s.status])).toEqual([["s", "paused"], ["paused", "paused"], ["done", "completed"], ["other", "active"], ["deleted", "active"]]);
    expect(tables.notifications[0]).toMatchObject({ user_id: "f", link: "/recherche/s" });
  });
  it("does not cancel completed or rejected proposals or notify twice on retry", async () => {
    const { admin, tables } = setup({ proposals: [
      { id: "p", search_id: "s", findr_id: "f", status: "pending" },
      { id: "done", search_id: "s", findr_id: "f", status: "completed" },
      { id: "no", search_id: "s", findr_id: "f", status: "rejected" },
    ] });
    await closeAccountListings(admin, "f", [], []);
    await closeAccountListings(admin, "f", [], []);
    expect(tables.proposals.map(p => p.status)).toEqual(["cancelled", "completed", "rejected"]);
    expect(tables.notifications).toHaveLength(1);
  });
  it("notifies the findr without linking to a search that will be deleted", async () => {
    const { admin, tables } = setup({ reservations: [] });
    await closeAccountListings(admin, "b", ["s"], []);
    expect(tables.proposals[0].status).toBe("cancelled");
    expect(tables.notifications[0]).toMatchObject({ user_id: "f", link: "/mon-espace" });
  });
  it("read failures stop deletion instead of treating missing data as an empty list", async () => {
    const { admin, fail } = setup(); fail("reservations");
    await expect(closeAccountListings(admin, "f", [], [])).rejects.toThrow("failed");
  });
  it("reads all pages even when the service returns less than the requested page size", async () => {
    const { admin } = setup({ searches: Array.from({ length: 5 }, (_, i) => ({ id: `${i}` })) }, 2);
    expect(await departureRows(() => admin.from("searches").select("id"))).toHaveLength(5);
  });
});
