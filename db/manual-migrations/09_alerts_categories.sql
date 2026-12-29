-- À exécuter manuellement par Thomas. Aucune ligne existante n'est modifiée.
-- Alertes findr : une alerte peut cibler un mot-clé, une catégorie, ou les deux.
-- Le réglage alert_digest_enabled est créé à false ; seul Thomas le passe à true.

-- 1. Nouvelles cibles d'alerte.
ALTER TABLE public.keyword_alerts ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.keyword_alerts ADD COLUMN IF NOT EXISTS subcategory text;

-- Un mot-clé n'est plus obligatoire : une alerte peut ne cibler qu'une catégorie.
ALTER TABLE public.keyword_alerts ALTER COLUMN keyword DROP NOT NULL;

-- Une alerte doit cibler au moins un mot-clé ou une catégorie.
ALTER TABLE public.keyword_alerts DROP CONSTRAINT IF EXISTS keyword_alerts_has_target;
ALTER TABLE public.keyword_alerts ADD CONSTRAINT keyword_alerts_has_target
  CHECK (btrim(coalesce(keyword, '')) <> '' OR btrim(coalesce(category, '')) <> '');

-- 2. Réglage du regroupement quotidien, jamais écrit par le code.
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS alert_digest_enabled boolean NOT NULL DEFAULT false;

-- 3. Contrôle à la saisie : mot-clé facultatif, mais au moins une cible et toujours 10 alertes maximum.
CREATE OR REPLACE FUNCTION public.enforce_keyword_alert_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer;
BEGIN
  NEW.keyword := nullif(btrim(coalesce(NEW.keyword, '')), '');
  NEW.category := nullif(btrim(coalesce(NEW.category, '')), '');
  NEW.subcategory := nullif(btrim(coalesce(NEW.subcategory, '')), '');
  -- Une sous-catégorie n'a de sens qu'avec sa catégorie.
  IF NEW.category IS NULL THEN
    NEW.subcategory := NULL;
  END IF;
  IF NEW.keyword IS NULL AND NEW.category IS NULL THEN
    RAISE EXCEPTION 'alert_needs_target';
  END IF;
  IF NEW.keyword IS NOT NULL AND length(NEW.keyword) < 2 THEN
    RAISE EXCEPTION 'keyword_too_short';
  END IF;
  SELECT count(*) INTO v_count FROM public.keyword_alerts WHERE user_id = NEW.user_id;
  IF v_count >= 10 THEN
    RAISE EXCEPTION 'keyword_alert_limit_reached';
  END IF;
  RETURN NEW;
END;
$function$;

-- 4. Notification à la publication d'une recherche : toutes les conditions renseignées
--    de l'alerte doivent être remplies, une seule notification par recherche et par
--    utilisateur, et jamais pour l'auteur de la recherche.
CREATE OR REPLACE FUNCTION public.notify_keyword_alerts()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM 'active' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, message, link)
  SELECT ka.user_id,
         'keyword_alert',
         'Une recherche correspond à ton alerte ''' ||
           min(coalesce(nullif(btrim(ka.keyword), ''), ka.category)) || '''',
         NEW.title,
         '/recherche/' || NEW.id
  FROM public.keyword_alerts ka
  WHERE ka.user_id <> NEW.user_id
    AND (ka.keyword IS NULL
         OR NEW.title ILIKE '%' || btrim(ka.keyword) || '%'
         OR (NEW.description IS NOT NULL AND NEW.description ILIKE '%' || btrim(ka.keyword) || '%'))
    AND (ka.category IS NULL OR NEW.category = ka.category)
    AND (ka.subcategory IS NULL OR NEW.subcategory = ka.subcategory)
  GROUP BY ka.user_id;

  RETURN NEW;
END;
$function$;
