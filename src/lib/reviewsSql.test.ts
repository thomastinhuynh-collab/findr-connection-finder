// Exécute les vrais fichiers SQL des avis dans une base PostgreSQL de test en mémoire (PGlite).
// Seul le strict nécessaire de la base existante est recréé ici ; aucune donnée réelle n'est touchée.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

const BUYR = "00000000-0000-0000-0000-00000000000b";
const FINDR = "00000000-0000-0000-0000-00000000000f";
const OTHER = "00000000-0000-0000-0000-0000000000aa";
const SEARCH = "00000000-0000-0000-0000-0000000000c1";
const PROPOSAL = "00000000-0000-0000-0000-0000000000d1";
const SALE = "00000000-0000-0000-0000-0000000000e1";

const sqlFile = (name: string) => readFileSync(resolve(process.cwd(), "db/manual-migrations", name), "utf8");

const EXISTING_SCHEMA = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;

  CREATE TABLE public.searches (id uuid PRIMARY KEY, title text NOT NULL);
  CREATE TABLE public.proposals (id uuid PRIMARY KEY, search_id uuid, title text NOT NULL);
  CREATE TABLE public.reservations (
    id uuid PRIMARY KEY, search_id uuid, proposal_id uuid, buyr_id uuid NOT NULL, findr_id uuid NOT NULL,
    payment_status text, dispute_open boolean NOT NULL DEFAULT false, dispute_status text,
    accepted_at timestamptz, label_provided_at timestamptz, shipped_at timestamptz, delivered_at timestamptz
  );
  ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
  GRANT SELECT, UPDATE ON public.reservations TO authenticated;
  CREATE POLICY participants_read ON public.reservations FOR SELECT TO authenticated
    USING (auth.uid() IN (buyr_id, findr_id));
  CREATE POLICY participants_update ON public.reservations FOR UPDATE TO authenticated
    USING (auth.uid() IN (buyr_id, findr_id));
  CREATE TABLE public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, type text NOT NULL,
    title text NOT NULL, message text, link text, created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE public.evaluations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), from_user_id uuid NOT NULL, to_user_id uuid NOT NULL,
    search_id uuid, rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5), comment text,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
  GRANT SELECT, INSERT ON public.evaluations TO authenticated, anon;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
  CREATE POLICY "Authenticated users can view evaluations" ON public.evaluations FOR SELECT TO authenticated USING (true);
  CREATE POLICY "Users can create evaluations" ON public.evaluations FOR INSERT WITH CHECK (auth.uid() = from_user_id);
  INSERT INTO public.evaluations (from_user_id, to_user_id, rating, comment) VALUES ('${OTHER}', '${FINDR}', 4, 'ancien avis');
`;

let db: PGlite;

/** Exécute une requête comme un utilisateur connecté (ou comme le serveur si uid est null). */
async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = [], role = "authenticated") {
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${uid ?? ""}', false); SET ROLE ${role};`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.sub', '', false);");
  }
}
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

const submit = (uid: string | null, rating: number, o: { criteria?: unknown; reason?: string | null; comment?: string | null } = {}) =>
  as<{ id: string }>(uid, "SELECT public.submit_evaluation($1, $2, $3::jsonb, $4, $5) AS id", [
    SALE, rating, o.criteria === undefined ? null : JSON.stringify(o.criteria), o.reason ?? null, o.comment ?? null,
  ]);
const open = (hoursAgo = 1) =>
  admin(`UPDATE public.reservations SET reviews_opened_at = now() - make_interval(hours => $1) WHERE id = $2`, [hoursAgo, SALE]);
const saleReviews = () =>
  admin<{ from_user_id: string; rating: number; is_automatic: boolean; published: boolean; comment: string | null; recipient_role: string }>(
    `SELECT from_user_id, rating, is_automatic, published_at IS NOT NULL AS published, comment, recipient_role
       FROM public.evaluations WHERE reservation_id = $1 ORDER BY created_at, from_user_id`, [SALE]);
const received = () => admin<{ user_id: string; link: string }>(`SELECT user_id, link FROM public.notifications WHERE type = 'review_received' ORDER BY user_id`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(EXISTING_SCHEMA);
  await db.exec(sqlFile("01_reviews_schema.sql"));
  await db.exec(sqlFile("02_reviews_functions.sql"));
  await db.exec(sqlFile("05_public_rating_summary.sql"));
  await db.exec(`INSERT INTO public.searches VALUES ('${SEARCH}', 'Recherche veste');
    INSERT INTO public.proposals VALUES ('${PROPOSAL}', '${SEARCH}', 'Veste Kenzo');`);
}, 120_000);

beforeEach(async () => {
  await db.exec(`
    DELETE FROM public.review_reports; DELETE FROM public.notifications;
    DELETE FROM public.evaluations WHERE reservation_id IS NOT NULL;
    DELETE FROM public.reservations;
    INSERT INTO public.reservations (id, search_id, proposal_id, buyr_id, findr_id, payment_status,
      accepted_at, label_provided_at, shipped_at, delivered_at)
    VALUES ('${SALE}', '${SEARCH}', '${PROPOSAL}', '${BUYR}', '${FINDR}', 'termine',
      now() - interval '10 days', now() - interval '8 days 12 hours', now() - interval '6 days', now() - interval '3 days');
  `);
});

describe("migration", () => {
  it("keeps the old review untouched and still visible", async () => {
    const rows = await as(BUYR, "SELECT rating, comment, reservation_id, published_at, is_automatic FROM public.evaluations WHERE reservation_id IS NULL");
    expect(rows).toEqual([{ rating: 4, comment: "ancien avis", reservation_id: null, published_at: null, is_automatic: false }]);
  });
  it("blocks direct inserts and direct writes to the review window", async () => {
    await expect(as(BUYR, `INSERT INTO public.evaluations (from_user_id, to_user_id, rating) VALUES ('${BUYR}', '${FINDR}', 5)`))
      .rejects.toThrow(/permission denied/);
    await expect(as(BUYR, `UPDATE public.reservations SET reviews_opened_at = now() WHERE id = '${SALE}'`))
      .rejects.toThrow(/review_window_server_only/);
    await expect(as(BUYR, `SELECT public.close_review_window('${SALE}')`)).rejects.toThrow(/permission denied/);
    await expect(as(BUYR, "SELECT * FROM public.review_reports")).rejects.toThrow(/permission denied/);
  });
});

describe("submit_evaluation", () => {
  it("refuses a signed-out caller, an outsider and a sale whose reviews are not open", async () => {
    await expect(submit(null, 5)).rejects.toThrow(/not_authenticated/);
    await expect(submit(BUYR, 5)).rejects.toThrow(/reviews_not_open/);
    await open();
    await expect(submit(OTHER, 5)).rejects.toThrow(/not_participant/);
  });

  it("refuses once the 72 h window has passed", async () => {
    await open(73);
    await expect(submit(BUYR, 5)).rejects.toThrow(/review_window_closed/);
    await open(71);
    await expect(submit(BUYR, 5)).resolves.toHaveLength(1);
  });

  it("requires a reason for 3 stars or fewer and ignores it from 4 stars", async () => {
    await open();
    await expect(submit(BUYR, 0)).rejects.toThrow(/invalid_rating/);
    await expect(submit(BUYR, 6)).rejects.toThrow(/invalid_rating/);
    await expect(submit(BUYR, 3)).rejects.toThrow(/low_reason_required/);
    await expect(submit(BUYR, 2, { reason: "   " })).rejects.toThrow(/low_reason_required/);
    await expect(submit(BUYR, 2, { reason: "autre chose" })).rejects.toThrow(/invalid_low_reason/);
    await submit(BUYR, 3, { reason: "damaged" });
    expect((await admin("SELECT low_reason FROM public.evaluations WHERE reservation_id = $1", [SALE]))[0]).toEqual({ low_reason: "damaged" });
    await submit(BUYR, 4, { reason: "damaged" });
    expect((await admin("SELECT rating, low_reason FROM public.evaluations WHERE reservation_id = $1", [SALE]))[0]).toEqual({ rating: 4, low_reason: null });
  });

  it("keeps only valid criteria for the direction, trims the comment and stores title, role and facts", async () => {
    await open();
    await submit(BUYR, 5, { criteria: { conformity: 5, packaging: 4, communication: 3 }, comment: "  Parfait  " });
    await expect(submit(FINDR, 5, { comment: "x".repeat(501) })).rejects.toThrow(/comment_too_long/);
    await submit(FINDR, 5, { criteria: { conformity: 5 }, comment: "   " });
    const rows = await admin<Record<string, unknown>>(
      "SELECT from_user_id, to_user_id, recipient_role, criteria, comment, item_title, facts FROM public.evaluations WHERE reservation_id = $1 ORDER BY recipient_role DESC", [SALE]);
    expect(rows[0]).toMatchObject({
      from_user_id: BUYR, to_user_id: FINDR, recipient_role: "findr",
      criteria: { conformity: 5, packaging: 4, communication: 3 }, comment: "Parfait", item_title: "Veste Kenzo",
      facts: { label_days: 1, ship_days: 2, on_time: true, receipt_days: 2 },
    });
    expect(rows[1]).toMatchObject({ from_user_id: FINDR, to_user_id: BUYR, recipient_role: "buyr", criteria: null, comment: null });
  });

  it("rejects out-of-range or unknown criteria by storing none", async () => {
    await open();
    await submit(FINDR, 5, { criteria: { communication: 6, reactivity: 2 } });
    expect((await admin("SELECT criteria FROM public.evaluations WHERE reservation_id = $1", [SALE]))[0]).toEqual({ criteria: null });
    await submit(FINDR, 5, { criteria: { communication: 4, reactivity: 2, clarity: 5 } });
    expect((await admin("SELECT criteria FROM public.evaluations WHERE reservation_id = $1", [SALE]))[0]).toEqual({ criteria: { communication: 4, reactivity: 2, clarity: 5 } });
  });

  it("hides the first review from everyone but its author, lets them correct it, then publishes both together", async () => {
    await open();
    const [{ id }] = await submit(BUYR, 4, { comment: "Bien" });
    expect(await saleReviews()).toMatchObject([{ from_user_id: BUYR, rating: 4, published: false }]);
    expect(await as(BUYR, "SELECT id FROM public.evaluations WHERE reservation_id = $1", [SALE])).toHaveLength(1);
    expect(await as(FINDR, "SELECT id FROM public.evaluations WHERE reservation_id = $1", [SALE])).toHaveLength(0);
    expect(await as(OTHER, "SELECT id FROM public.evaluations WHERE reservation_id = $1", [SALE])).toHaveLength(0);
    expect(await received()).toHaveLength(0);

    const [{ id: again }] = await submit(BUYR, 5, { comment: "Très bien" });
    expect(again).toBe(id);
    expect(await saleReviews()).toMatchObject([{ from_user_id: BUYR, rating: 5, comment: "Très bien", published: false }]);

    await submit(FINDR, 5);
    expect(await saleReviews()).toMatchObject([
      { from_user_id: BUYR, published: true, recipient_role: "findr" },
      { from_user_id: FINDR, published: true, recipient_role: "buyr" },
    ]);
    expect(await as(OTHER, "SELECT id FROM public.evaluations WHERE reservation_id = $1", [SALE])).toHaveLength(2);
    expect(await received()).toEqual([
      { user_id: BUYR, link: `/profil/${BUYR}/evaluations` },
      { user_id: FINDR, link: `/profil/${FINDR}/evaluations` },
    ]);
    expect((await admin("SELECT reviews_closed_at IS NOT NULL AS closed FROM public.reservations"))[0]).toEqual({ closed: true });

    await expect(submit(BUYR, 1, { reason: "other" })).rejects.toThrow(/review_already_published/);
    await expect(submit(FINDR, 4)).rejects.toThrow(/review_already_published/);
  });

  it("allows one review per person and per sale", async () => {
    await open();
    await submit(BUYR, 5);
    await expect(admin(
      `INSERT INTO public.evaluations (from_user_id, to_user_id, reservation_id, rating) VALUES ('${BUYR}', '${FINDR}', '${SALE}', 5)`,
    )).rejects.toThrow(/evaluations_reservation_author_key/);
  });

  it("refuses any review when a dispute exists or existed", async () => {
    await open();
    await admin("UPDATE public.reservations SET dispute_open = true");
    await expect(submit(BUYR, 5)).rejects.toThrow(/review_dispute/);
    await admin("UPDATE public.reservations SET dispute_open = false, dispute_status = 'resolu'");
    await expect(submit(FINDR, 5)).rejects.toThrow(/review_dispute/);
    expect(await saleReviews()).toHaveLength(0);
  });
});

describe("close_review_window", () => {
  const close = () => as<{ r: string }>(null, `SELECT public.close_review_window('${SALE}') AS r`, [], "service_role");

  it("does nothing before 72 h", async () => {
    await open(71);
    expect(await close()).toEqual([{ r: "too_early" }]);
    expect(await saleReviews()).toHaveLength(0);
  });

  it("adds a 5-star automatic review for whoever gave none, then publishes everything once", async () => {
    await open(60);
    await submit(BUYR, 2, { reason: "damaged", comment: "Abîmé" });
    await open(73);
    expect(await close()).toEqual([{ r: "closed" }]);
    expect(await saleReviews()).toMatchObject([
      { from_user_id: BUYR, rating: 2, is_automatic: false, published: true, comment: "Abîmé" },
      { from_user_id: FINDR, rating: 5, is_automatic: true, published: true, comment: null, recipient_role: "buyr" },
    ]);
    expect((await admin("SELECT criteria, item_title, facts FROM public.evaluations WHERE is_automatic"))[0]).toMatchObject({
      criteria: null, item_title: "Veste Kenzo", facts: { label_days: 1, ship_days: 2, on_time: true },
    });
    expect(await received()).toHaveLength(2);
    expect(await close()).toEqual([{ r: "skipped" }]);
    expect(await saleReviews()).toHaveLength(2);
    expect(await received()).toHaveLength(2);
  });

  it("gives both people an automatic review when nobody reviewed", async () => {
    await open(100);
    expect(await close()).toEqual([{ r: "closed" }]);
    expect(await saleReviews()).toMatchObject([
      { from_user_id: BUYR, rating: 5, is_automatic: true, published: true },
      { from_user_id: FINDR, rating: 5, is_automatic: true, published: true },
    ]);
  });

  it("creates and publishes nothing when a dispute appeared meanwhile", async () => {
    await open(60);
    await submit(BUYR, 5);
    await open(80);
    await admin("UPDATE public.reservations SET dispute_open = true");
    expect(await close()).toEqual([{ r: "dispute" }]);
    expect(await saleReviews()).toMatchObject([{ from_user_id: BUYR, published: false }]);
    expect(await received()).toHaveLength(0);
  });
});

describe("reply, report and summary", () => {
  const publishBoth = async () => {
    await open();
    await submit(BUYR, 4, { comment: "Bien" });
    await submit(FINDR, 5);
    return (await admin<{ id: string }>("SELECT id FROM public.evaluations WHERE from_user_id = $1 AND reservation_id = $2", [BUYR, SALE]))[0].id;
  };

  it("lets only the recipient reply once, never to an unpublished or automatic review", async () => {
    await open();
    const [{ id: hidden }] = await submit(BUYR, 4);
    await expect(as(FINDR, "SELECT public.reply_to_evaluation($1, 'Merci')", [hidden])).rejects.toThrow(/review_not_found/);
    await submit(FINDR, 5);
    await expect(as(BUYR, "SELECT public.reply_to_evaluation($1, 'Merci')", [hidden])).rejects.toThrow(/not_recipient/);
    await expect(as(FINDR, "SELECT public.reply_to_evaluation($1, $2)", [hidden, "x".repeat(301)])).rejects.toThrow(/reply_too_long/);
    await as(FINDR, "SELECT public.reply_to_evaluation($1, '  Merci  ')", [hidden]);
    expect((await admin("SELECT reply_text, replied_at IS NOT NULL AS replied FROM public.evaluations WHERE id = $1", [hidden]))[0])
      .toEqual({ reply_text: "Merci", replied: true });
    await expect(as(FINDR, "SELECT public.reply_to_evaluation($1, 'Encore')", [hidden])).rejects.toThrow(/already_replied/);

    await admin("UPDATE public.evaluations SET is_automatic = true WHERE from_user_id = $1 AND reservation_id = $2", [FINDR, SALE]);
    const [{ id: auto }] = await admin<{ id: string }>("SELECT id FROM public.evaluations WHERE is_automatic");
    await expect(as(BUYR, "SELECT public.reply_to_evaluation($1, 'Merci')", [auto])).rejects.toThrow(/automatic_review/);
  });

  it("lets a signed-in person report a published review of someone else once", async () => {
    const id = await publishBoth();
    await expect(as(BUYR, "SELECT public.report_evaluation($1, 'Faux')", [id])).rejects.toThrow(/own_review/);
    await expect(as(null, "SELECT public.report_evaluation($1, 'Faux')", [id])).rejects.toThrow(/not_authenticated/);
    await expect(as(OTHER, "SELECT public.report_evaluation($1, ' ')", [id])).rejects.toThrow(/reason_required/);
    await as(OTHER, "SELECT public.report_evaluation($1, 'Propos insultants')", [id]);
    await expect(as(OTHER, "SELECT public.report_evaluation($1, 'Encore')", [id])).rejects.toThrow(/already_reported/);
    expect(await admin("SELECT reporter_id, reason FROM public.review_reports")).toEqual([{ reporter_id: OTHER, reason: "Propos insultants" }]);
  });

  it("averages published and old reviews to one decimal, all roles together, and ignores hidden ones", async () => {
    const summary = (uid: string) => as(BUYR, "SELECT average::float8 AS average, total, as_findr, as_buyr FROM public.get_rating_summary($1)", [uid]);
    await open();
    await submit(BUYR, 3, { reason: "other" });
    expect(await summary(FINDR)).toEqual([{ average: 4, total: 1, as_findr: 0, as_buyr: 0 }]);
    await submit(FINDR, 5);
    expect(await summary(FINDR)).toEqual([{ average: 3.5, total: 2, as_findr: 1, as_buyr: 0 }]);
    expect(await summary(BUYR)).toEqual([{ average: 5, total: 1, as_findr: 0, as_buyr: 1 }]);
    expect(await summary(OTHER)).toEqual([{ average: null, total: 0, as_findr: 0, as_buyr: 0 }]);
    expect(await as(null, "SELECT average::float8 AS average, total, as_findr, as_buyr FROM public.get_rating_summary($1)", [FINDR], "anon"))
      .toEqual([{ average: 3.5, total: 2, as_findr: 1, as_buyr: 0 }]);
  });

  it("anon can read only summary totals, not review details or unpublished ratings", async () => {
    await open();
    await submit(BUYR, 1, { reason: "other", comment: "Secret avant publication" });
    expect(await as(null, "SELECT average::float8 AS average, total, as_findr, as_buyr FROM public.get_rating_summary($1)", [FINDR], "anon"))
      .toEqual([{ average: 4, total: 1, as_findr: 0, as_buyr: 0 }]);
    await expect(as(null, "SELECT comment FROM public.evaluations", [], "anon")).rejects.toThrow(/permission denied/);
    await expect(as(null, "SELECT public.submit_evaluation($1, 5, null, null, null)", [SALE], "anon")).rejects.toThrow(/permission denied/);
    expect(await as(null, "SELECT * FROM public.get_rating_summary($1)", [OTHER], "anon"))
      .toEqual([{ average: null, total: 0, as_findr: 0, as_buyr: 0 }]);
  });
});
