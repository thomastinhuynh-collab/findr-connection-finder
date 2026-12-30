import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const sql = readFileSync("db/manual-migrations/09_alerts_categories.sql", "utf8");
const uniquenessSql = readFileSync("db/manual-migrations/10_alerts_keyword_per_category.sql", "utf8");

const OWNER = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE public.app_settings (id boolean PRIMARY KEY DEFAULT true);
    INSERT INTO public.app_settings (id) VALUES (true);
    CREATE TABLE public.keyword_alerts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      keyword text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX idx_keyword_alerts_user_keyword ON public.keyword_alerts(user_id, lower(keyword));
    CREATE TABLE public.searches (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      title text NOT NULL,
      description text,
      category text NOT NULL,
      subcategory text,
      status text
    );
    CREATE TABLE public.notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      type text NOT NULL,
      title text NOT NULL,
      message text,
      link text
    );
  `);
  // Le fichier SQL crée les fonctions ; les triggers sont posés ensuite, une fonction doit exister avant son trigger.
  await db.exec(sql);
  await db.exec(uniquenessSql);
  await db.exec(`
    CREATE TRIGGER trg_enforce_keyword_alert_limit BEFORE INSERT ON public.keyword_alerts
      FOR EACH ROW EXECUTE FUNCTION public.enforce_keyword_alert_limit();
    CREATE TRIGGER trg_notify_keyword_alerts AFTER INSERT ON public.searches
      FOR EACH ROW EXECUTE FUNCTION public.notify_keyword_alerts();
  `);
}, 120000);

afterAll(async () => {
  await db?.close();
});

async function addAlert(values: { keyword?: string | null; category?: string | null; subcategory?: string | null }, user = OTHER) {
  await db.exec(
    `INSERT INTO public.keyword_alerts (user_id, keyword, category, subcategory) VALUES ('${user}', ${
      values.keyword === null || values.keyword === undefined ? "NULL" : `'${values.keyword}'`
    }, ${values.category ? `'${values.category}'` : "NULL"}, ${values.subcategory ? `'${values.subcategory}'` : "NULL"});`,
  );
}

async function addSearch(values: { title: string; description?: string | null; category?: string; subcategory?: string | null; status?: string }, user = OWNER) {
  await db.exec(
    `INSERT INTO public.searches (user_id, title, description, category, subcategory, status) VALUES ('${user}', '${values.title}', ${
      values.description ? `'${values.description}'` : "NULL"
    }, '${values.category ?? "Mode & Maroquinerie"}', ${values.subcategory ? `'${values.subcategory}'` : "NULL"}, '${values.status ?? "active"}');`,
  );
}

async function notifications() {
  const { rows } = await db.query("SELECT user_id, type, title, message, link FROM public.notifications ORDER BY title");
  return rows as Array<{ user_id: string; type: string; title: string; message: string; link: string }>;
}

async function reset() {
  await db.exec("DELETE FROM public.notifications; DELETE FROM public.searches; DELETE FROM public.keyword_alerts;");
}

describe("migration manuelle des alertes", () => {
  it("ajoute les colonnes et le réglage sans toucher aux lignes existantes", async () => {
    const columns = await db.query(
      "SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='keyword_alerts' AND column_name IN ('keyword','category','subcategory') ORDER BY column_name",
    );
    expect((columns.rows as Array<{ column_name: string; is_nullable: string }>).map((r) => r.column_name)).toEqual([
      "category",
      "keyword",
      "subcategory",
    ]);
    expect((columns.rows as Array<{ column_name: string; is_nullable: string }>).find((r) => r.column_name === "keyword")?.is_nullable).toBe("YES");

    const settings = await db.query(
      "SELECT alert_digest_enabled FROM public.app_settings",
    );
    expect((settings.rows as Array<{ alert_digest_enabled: boolean }>).map((r) => r.alert_digest_enabled)).toEqual([false]);
  });

  it("autorise le même mot-clé seul et dans plusieurs catégories, mais refuse le doublon exact", async () => {
    await reset();
    await addAlert({ keyword: "veste" });
    await addAlert({ keyword: "veste", category: "Mode & Maroquinerie" });
    await addAlert({ keyword: "veste", category: "Livres & BD" });
    await addAlert({ keyword: "veste", category: "Mode & Maroquinerie", subcategory: "Vestes & Manteaux" });
    await expect(addAlert({ keyword: "VESTE", category: "Mode & Maroquinerie" })).rejects.toThrow("duplicate key");
    const { rows } = await db.query("SELECT count(*)::int AS total FROM public.keyword_alerts");
    expect((rows as Array<{ total: number }>)[0].total).toBe(4);
  });

  it("refuse aussi le doublon exact d'une alerte à catégorie seule", async () => {
    await reset();
    await addAlert({ keyword: null, category: "Livres & BD" });
    await expect(addAlert({ keyword: null, category: "Livres & BD" })).rejects.toThrow("duplicate key");
  });

  it("motive une alerte à mot-clé seul dans le titre ou la description", async () => {
    await reset();
    await addAlert({ keyword: "montre" });
    await addSearch({ title: "Veste en cuir" });
    expect(await notifications()).toEqual([]);
    await addSearch({ title: "Montre Omega", description: null });
    let rows = await notifications();
    expect(rows).toHaveLength(1);
    expect(rows[0].link).toContain("/recherche/");
    await reset();
    await addAlert({ keyword: "omega" });
    await addSearch({ title: "Montre", description: "bracelet Omega" });
    rows = await notifications();
    expect(rows).toHaveLength(1);
  });

  it("motive une alerte à catégorie seule sur toute la catégorie", async () => {
    await reset();
    await addAlert({ keyword: null, category: "Livres & BD" });
    await addSearch({ title: "Importe quoi", category: "Mode & Maroquinerie" });
    expect(await notifications()).toEqual([]);
    await addSearch({ title: "Importe quoi", category: "Livres & BD" });
    expect(await notifications()).toHaveLength(1);
  });

  it("motive les deux ensemble : le mot-clé et la catégorie", async () => {
    await reset();
    await addAlert({ keyword: "montre", category: "Livres & BD" });
    await addSearch({ title: "Montre Omega", category: "Mode & Maroquinerie" });
    expect(await notifications()).toEqual([]);
    await addSearch({ title: "Montre Omega", category: "Livres & BD" });
    expect(await notifications()).toHaveLength(1);
  });

  it("ajoute la sous-catégorie à sa catégorie", async () => {
    await reset();
    await addAlert({ keyword: null, category: "Mode & Maroquinerie", subcategory: "Chaussures" });
    await addSearch({ title: "Sac", category: "Mode & Maroquinerie", subcategory: "Vestes & Manteaux" });
    expect(await notifications()).toEqual([]);
    await addSearch({ title: "Bottes", category: "Mode & Maroquinerie", subcategory: "Chaussures" });
    expect(await notifications()).toHaveLength(1);
  });

  it("ne notifie jamais l'auteur de la recherche", async () => {
    await reset();
    await addAlert({ keyword: "montre" }, OWNER);
    await addSearch({ title: "Montre Omega" }, OWNER);
    expect(await notifications()).toEqual([]);
  });

  it("une seule notification par recherche et par utilisateur, même avec deux alertes correspondantes", async () => {
    await reset();
    await addAlert({ keyword: "montre" });
    await addAlert({ keyword: "omega" });
    await addSearch({ title: "Montre Omega" });
    const rows = await notifications();
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe(OTHER);
  });

  it("ignore une recherche qui n'est pas active", async () => {
    await reset();
    await addAlert({ keyword: "montre" });
    await addSearch({ title: "Montre Omega", status: "paused" });
    expect(await notifications()).toEqual([]);
  });

  it("refuse une alerte sans mot-clé ni catégorie", async () => {
    await reset();
    await expect(addAlert({ keyword: null })).rejects.toThrow("alert_needs_target");
    await expect(addAlert({ keyword: "   " })).rejects.toThrow("alert_needs_target");
  });

  it("refuse un mot-clé trop court mais accepte une catégorie seule", async () => {
    await reset();
    await expect(addAlert({ keyword: "m" })).rejects.toThrow("keyword_too_short");
    await expect(addAlert({ keyword: null, category: "Livres & BD" })).resolves.toBeUndefined();
  });

  it("écarte une sous-catégorie sans sa catégorie", async () => {
    await reset();
    await addAlert({ keyword: "montre", subcategory: "Chaussures" });
    const { rows } = await db.query("SELECT subcategory FROM public.keyword_alerts");
    expect((rows as Array<{ subcategory: string | null }>).map((r) => r.subcategory)).toEqual([null]);
  });

  it("garde la limite de 10 alertes", async () => {
    await reset();
    for (let i = 0; i < 10; i++) await addAlert({ keyword: `mot${i}` });
    await expect(addAlert({ keyword: "onzieme" })).rejects.toThrow("keyword_alert_limit_reached");
  });
});
