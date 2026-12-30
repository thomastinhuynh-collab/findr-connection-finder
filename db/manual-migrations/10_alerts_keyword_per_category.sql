-- À exécuter manuellement par Thomas, après 09_alerts_categories.sql.
-- Autorise le même mot-clé seul ou dans plusieurs catégories.
-- Seules les alertes strictement identiques (mot-clé, catégorie, sous-catégorie) sont refusées.

DROP INDEX IF EXISTS public.idx_keyword_alerts_user_keyword;

CREATE UNIQUE INDEX IF NOT EXISTS idx_keyword_alerts_user_target
  ON public.keyword_alerts (
    user_id,
    lower(coalesce(keyword, '')),
    coalesce(category, ''),
    coalesce(subcategory, '')
  );
