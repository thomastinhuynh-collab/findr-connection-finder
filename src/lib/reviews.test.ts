import { describe, expect, it, vi } from "vitest";
import {
  isNewReceipt,
  openReviews,
  REVIEW_REMINDER_HOURS,
  REVIEW_WINDOW_HOURS,
  runReviewDeadlines,
} from "../../supabase/functions/_shared/reviews";
import { buildEmail, SITE_URL } from "../../supabase/functions/_shared/emails";

const H = 3_600_000;
const NOW = Date.parse("2026-12-23T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * H).toISOString();

type Row = Record<string, unknown>;

/** Base en mémoire qui imite les appels du client serveur utilisés par les avis. */
function fakeAdmin(tables: Record<string, Row[]>) {
  const rpcCalls: string[] = [];
  const from = (name: string) => {
    const rows = (tables[name] ??= []);
    const filters: Array<(r: Row) => boolean> = [];
    let patch: Row | null = null;
    let max = Infinity;
    let single = false;
    const q = {
      select: () => q,
      update: (p: Row) => ((patch = p), q),
      insert: (v: Row | Row[]) => (rows.push(...(Array.isArray(v) ? v : [v])), Promise.resolve({ error: null })),
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), q),
      lte: (c: string, v: string) => (filters.push((r) => r[c] != null && (r[c] as string) <= v), q),
      gt: (c: string, v: string) => (filters.push((r) => r[c] != null && (r[c] as string) > v), q),
      order: () => q,
      limit: (n: number) => ((max = n), q),
      maybeSingle: () => ((single = true), q),
      then: (resolve: (v: { data: unknown; error: null }) => void) => {
        const hit = rows.filter((r) => filters.every((f) => f(r))).slice(0, max);
        if (patch) hit.forEach((r) => Object.assign(r, patch));
        resolve({ data: single ? hit[0] ?? null : hit, error: null });
      },
    };
    return q;
  };
  const rpc = async (fn: string, args: { p_reservation_id: string }) => {
    rpcCalls.push(`${fn}:${args.p_reservation_id}`);
    const r = tables.reservations.find((x) => x.id === args.p_reservation_id)!;
    if (r.dispute_open || r.dispute_status) return { data: "dispute", error: null };
    r.reviews_closed_at = new Date(NOW).toISOString();
    return { data: "closed", error: null };
  };
  return { from, rpc, rpcCalls, tables };
}

const sale = (o: Row = {}): Row => ({
  id: "r-1",
  buyr_id: "buyr",
  findr_id: "findr",
  proposal_id: "p-1",
  dispute_open: false,
  dispute_status: null,
  reviews_opened_at: null,
  reviews_reminded_at: null,
  reviews_closed_at: null,
  ...o,
});
const db = (reservations: Row[], evaluations: Row[] = []) =>
  fakeAdmin({ reservations, evaluations, notifications: [], proposals: [{ id: "p-1", title: "Veste Kenzo" }] });

describe("isNewReceipt", () => {
  it("opens when the receipt has just been recorded", () => {
    expect(isNewReceipt({ payment_status: "livre" })).toBe(true);
    expect(isNewReceipt({ payment_status: "expedie" })).toBe(true);
    expect(isNewReceipt(undefined)).toBe(true);
  });
  it("does not reopen a sale already finished or already in payout review after receipt", () => {
    expect(isNewReceipt({ payment_status: "termine" })).toBe(false);
    expect(isNewReceipt({ payment_status: "versement_en_revue", tracking_review_notified_at: null })).toBe(false);
  });
  it("opens when a sale held for tracking review is finally released", () => {
    expect(isNewReceipt({ payment_status: "versement_en_revue", tracking_review_notified_at: ago(10) })).toBe(true);
  });
});

describe("openReviews", () => {
  it("opens once: two calls give one opening and one series of notifications and emails", async () => {
    const admin = db([sale()]);
    const send = vi.fn().mockResolvedValue(true);
    expect(await openReviews(admin, sale() as never, { payment_status: "livre" }, send)).toBe(true);
    const openedAt = admin.tables.reservations[0].reviews_opened_at;
    expect(openedAt).toBeTruthy();
    expect(await openReviews(admin, sale() as never, { payment_status: "livre" }, send)).toBe(false);

    expect(admin.tables.reservations[0].reviews_opened_at).toBe(openedAt);
    expect(admin.tables.notifications).toHaveLength(2);
    expect(admin.tables.notifications.map((n) => n.user_id).sort()).toEqual(["buyr", "findr"]);
    expect(admin.tables.notifications[0]).toMatchObject({
      type: "review_invite",
      title: "Laisse ton avis",
      message: "Ta vente « Veste Kenzo » est terminée. Tu as 3 jours pour laisser ton avis.",
      link: "/transaction/r-1?avis=1",
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith(admin, "buyr", "review_invite", { reservationId: "r-1", itemTitle: "Veste Kenzo" });
  });

  it("opens nothing when a dispute exists or existed", async () => {
    for (const dispute of [{ dispute_open: true }, { dispute_status: "resolu" }]) {
      const admin = db([sale(dispute)]);
      const send = vi.fn();
      expect(await openReviews(admin, sale() as never, { payment_status: "livre" }, send)).toBe(false);
      expect(admin.tables.reservations[0].reviews_opened_at).toBeNull();
      expect(admin.tables.notifications).toHaveLength(0);
      expect(send).not.toHaveBeenCalled();
    }
  });

  it("opens nothing for a sale whose receipt was recorded earlier", async () => {
    const admin = db([sale()]);
    expect(await openReviews(admin, sale() as never, { payment_status: "versement_en_revue" }, vi.fn())).toBe(false);
    expect(admin.tables.reservations[0].reviews_opened_at).toBeNull();
  });

  it("never throws, so a payout is never interrupted", async () => {
    const broken = { from: () => { throw new Error("column does not exist"); } };
    await expect(openReviews(broken, sale() as never, { payment_status: "livre" }, vi.fn())).resolves.toBe(false);
  });
});

describe("runReviewDeadlines", () => {
  it("uses a 48 h reminder and a 72 h window", () => {
    expect(REVIEW_REMINDER_HOURS).toBe(48);
    expect(REVIEW_WINDOW_HOURS).toBe(72);
  });

  it("reminds once, only the person who has not reviewed yet", async () => {
    const admin = db(
      [sale({ reviews_opened_at: ago(49) }), sale({ id: "r-early", reviews_opened_at: ago(47) })],
      [{ reservation_id: "r-1", from_user_id: "buyr" }],
    );
    const send = vi.fn().mockResolvedValue(true);

    expect(await runReviewDeadlines(admin, NOW, send)).toEqual({ reminded: 1, closed: 0 });
    expect(await runReviewDeadlines(admin, NOW, send)).toEqual({ reminded: 0, closed: 0 });

    expect(admin.tables.notifications).toHaveLength(1);
    expect(admin.tables.notifications[0]).toMatchObject({
      user_id: "findr",
      type: "review_reminder",
      message: "Il te reste 24 h pour donner ton avis sur « Veste Kenzo ».",
      link: "/transaction/r-1?avis=1",
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(admin, "findr", "review_reminder", { reservationId: "r-1", itemTitle: "Veste Kenzo" });
    expect(admin.tables.reservations[0].reviews_reminded_at).toBeTruthy();
    expect(admin.tables.reservations[1].reviews_reminded_at).toBeNull();
    expect(admin.rpcCalls).toEqual([]);
  });

  it("closes the window at 72 h with the automatic reviews, once", async () => {
    const admin = db([
      sale({ reviews_opened_at: ago(73), reviews_reminded_at: ago(24) }),
      sale({ id: "r-open", reviews_opened_at: ago(71), reviews_reminded_at: ago(22) }),
    ]);
    const send = vi.fn();
    expect(await runReviewDeadlines(admin, NOW, send)).toEqual({ reminded: 0, closed: 1 });
    expect(await runReviewDeadlines(admin, NOW, send)).toEqual({ reminded: 0, closed: 0 });
    expect(admin.rpcCalls).toEqual(["close_review_window:r-1"]);
    expect(send).not.toHaveBeenCalled();
  });

  it("does nothing for a sale with a dispute: no reminder, no automatic review, no publication", async () => {
    const admin = db([
      sale({ id: "r-a", reviews_opened_at: ago(50), dispute_open: true }),
      sale({ id: "r-b", reviews_opened_at: ago(80), dispute_status: "ouvert" }),
    ]);
    const send = vi.fn();
    expect(await runReviewDeadlines(admin, NOW, send)).toEqual({ reminded: 0, closed: 0 });
    expect(admin.rpcCalls).toEqual([]);
    expect(admin.tables.notifications).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
    expect(admin.tables.reservations.every((r) => !r.reviews_reminded_at && !r.reviews_closed_at)).toBe(true);
  });
});

describe("review emails", () => {
  const reservationId = "f23c8b7a-e7a2-4659-942b-7ad2b284ab19";
  for (const type of ["review_invite", "review_reminder"] as const) {
    it(`${type} has a « Laisser mon avis » button to the transaction and no forbidden word`, () => {
      const { subject, html } = buildEmail(type, { reservationId, itemTitle: "Veste Kenzo", firstName: "Olga" });
      const cta = html.match(/<a href="([^"]+)" style="display:inline-block[^>]*>([^<]+)</);
      expect(cta?.[1]).toBe(`${SITE_URL}/transaction/${reservationId}?avis=1`);
      expect(cta?.[2]).toBe("Laisser mon avis");
      expect(html).toContain("Veste Kenzo");
      expect(`${subject} ${html}`).not.toMatch(/portefeuille|solde|wallet|séquestre|versement|€/i);
    });
  }
  it("gives the 24 h reminder its exact sentence", () => {
    expect(buildEmail("review_reminder", { reservationId }).html).toContain("il te reste 24 h pour donner ton avis.");
  });
});
