// Exécute le vrai fichier SQL du garde-fou Stripe dans une base PostgreSQL de test en mémoire (PGlite).
// Seul le strict nécessaire de la base existante est recréé ici ; aucune donnée réelle n'est touchée.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const READY = "00000000-0000-0000-0000-00000000000f";
const NOT_READY = "00000000-0000-0000-0000-0000000000aa";

const EXISTING_SCHEMA = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;

  CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, stripe_onboarding_complete boolean NOT NULL DEFAULT false);
  CREATE TABLE public.proposals (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), findr_id uuid NOT NULL, title text NOT NULL);
  GRANT SELECT, INSERT, UPDATE ON public.proposals TO authenticated;
  INSERT INTO public.profiles VALUES ('${READY}', true), ('${NOT_READY}', false);
  INSERT INTO public.proposals (findr_id, title) VALUES ('${NOT_READY}', 'ancienne proposition');
`;

let db: PGlite;

/** Exécute une requête comme un utilisateur connecté, ou comme le serveur si uid est null. */
async function as(uid: string | null, sql: string) {
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${uid ?? ""}', false); ${uid ? "SET ROLE authenticated;" : ""}`);
  try {
    return (await db.query(sql)).rows;
  } finally {
    await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.sub', '', false);");
  }
}
const propose = (uid: string | null, findr: string) =>
  as(uid, `INSERT INTO public.proposals (findr_id, title) VALUES ('${findr}', 'nouvelle') RETURNING id`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(EXISTING_SCHEMA);
  await db.exec(readFileSync(resolve(process.cwd(), "db/manual-migrations/04_guard_proposal_stripe.sql"), "utf8"));
}, 120_000);

describe("garde-fou Stripe sur les propositions", () => {
  it("refuse la proposition d'un findr sans paiements configurés", async () => {
    await expect(propose(NOT_READY, NOT_READY)).rejects.toThrow(/stripe_onboarding_incomplete/);
  });
  it("accepte la proposition d'un findr avec paiements configurés", async () => {
    await expect(propose(READY, READY)).resolves.toHaveLength(1);
  });
  it("laisse passer un appel serveur", async () => {
    await expect(propose(null, NOT_READY)).resolves.toHaveLength(1);
  });
  it("ne bloque pas la modification d'une proposition existante", async () => {
    await expect(as(NOT_READY, "UPDATE public.proposals SET title = 'modifiée' WHERE title = 'ancienne proposition' RETURNING id"))
      .resolves.toHaveLength(1);
  });
});
