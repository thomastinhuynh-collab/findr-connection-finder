import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AdminKpis } from "./adminKpis";

const sql = readFileSync("db/manual-migrations/11_admin_kpis.sql", "utf8");

const ADMIN = "11111111-1111-1111-1111-111111111111";
const MEMBER = "22222222-2222-2222-2222-222222222222";

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text,
      created_at timestamptz NOT NULL DEFAULT now(), email_confirmed_at timestamptz, deleted_at timestamptz);
    CREATE FUNCTION public.has_role(_user_id uuid, _role text) RETURNS boolean LANGUAGE sql STABLE
      AS $$ SELECT coalesce(_user_id = '${ADMIN}'::uuid AND _role = 'admin', false) $$;
    CREATE TABLE public.searches (id int PRIMARY KEY, status text, created_at timestamptz NOT NULL);
    CREATE TABLE public.proposals (search_id int, created_at timestamptz NOT NULL);
    CREATE TABLE public.reservations (payment_status text, object_price numeric, total_buyr_amount numeric);
    CREATE TABLE public.evaluations (rating int NOT NULL, is_automatic boolean NOT NULL);

    INSERT INTO auth.users (id, email, created_at, email_confirmed_at) VALUES
      ('${ADMIN}', 'admin@example.com', now() - interval '30 days', now()),
      ('${MEMBER}', 'member@example.com', now() - interval '2 days', now());
    INSERT INTO auth.users (email, email_confirmed_at, deleted_at) VALUES
      ('pending@example.com', NULL, NULL), ('gone@example.com', now(), now());

    -- 1 : réponse en 10 h ; 2 : réponse après 100 h ; 3 : aucune réponse ; 4 : trop récente, répondue en 20 h.
    INSERT INTO public.searches VALUES
      (1, 'active', now() - interval '200 hours'), (2, 'reserved', now() - interval '200 hours'),
      (3, 'paused', now() - interval '80 hours'), (4, 'active', now() - interval '30 hours');
    INSERT INTO public.proposals VALUES
      (1, now() - interval '190 hours'), (1, now() - interval '5 hours'),
      (2, now() - interval '100 hours'), (4, now() - interval '10 hours');

    INSERT INTO public.reservations VALUES
      ('termine', 50, 52.5), ('termine', 100, 104.5), ('expedie', 30, 31.7), ('annule', 10, 10.9),
      ('en_attente_paiement', 70, 73.3), ('pending', 70, 73.3), (NULL, NULL, NULL);
    INSERT INTO public.evaluations VALUES (5, false), (4, false), (2, false), (5, true);
  `);
  await db.exec(sql);
}, 120000);

afterAll(async () => {
  await db?.close();
});

async function kpisAs(uid: string) {
  await db.exec(`SELECT set_config('test.uid', '${uid}', false)`);
  const { rows } = await db.query("SELECT public.admin_kpis() AS kpis");
  return (rows as Array<{ kpis: AdminKpis }>)[0].kpis;
}

describe("admin_kpis()", () => {
  it("refuse un membre qui n'est pas admin et un visiteur", async () => {
    await expect(kpisAs(MEMBER)).rejects.toThrow("not_authorized");
    await expect(kpisAs("")).rejects.toThrow("not_authorized");
  });

  it("n'est pas exécutable sans connexion", async () => {
    const { rows } = await db.query(
      "SELECT has_function_privilege('anon', 'public.admin_kpis()', 'EXECUTE') AS anon, has_function_privilege('authenticated', 'public.admin_kpis()', 'EXECUTE') AS auth",
    );
    expect(rows).toEqual([{ anon: false, auth: true }]);
  });

  it("calcule les totaux, sans nom ni adresse email", async () => {
    const kpis = await kpisAs(ADMIN);
    expect(kpis).toMatchObject({
      members_total: 2,
      members_new_7d: 1,
      members_unconfirmed: 1,
      searches_total: 4,
      searches_open: 2,
      proposals_total: 4,
      searches_72h_eligible: 3,
      searches_72h_answered: 1,
      sales_by_status: { termine: 2, expedie: 1, annule: 1 },
      reviews_total: 3,
      reviews_automatic: 1,
    });
    // Délais de première proposition : 10 h, 20 h et 100 h.
    expect(Number(kpis.first_proposal_median_hours)).toBeCloseTo(20, 1);
    expect(Number(kpis.completed_total_paid)).toBe(157);
    expect(Number(kpis.completed_object_total)).toBe(150);
    expect(Number(kpis.reviews_average)).toBe(3.7);
    expect(JSON.stringify(kpis)).not.toContain("@");
  });
});
