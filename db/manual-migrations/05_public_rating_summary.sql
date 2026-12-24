-- À exécuter manuellement par Thomas, après 01 et 02.
-- Rend uniquement la moyenne et les totaux publics. Aucun avis existant n'est modifié.
CREATE OR REPLACE FUNCTION public.get_rating_summary(p_user_id uuid)
RETURNS TABLE(average numeric, total int, as_findr int, as_buyr int)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT round(avg(e.rating)::numeric, 1),
         count(*)::int,
         (count(*) FILTER (WHERE e.recipient_role = 'findr'))::int,
         (count(*) FILTER (WHERE e.recipient_role = 'buyr'))::int
    FROM public.evaluations e
   WHERE e.to_user_id = p_user_id
     AND (e.published_at IS NOT NULL OR e.reservation_id IS NULL);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_rating_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_rating_summary(uuid) TO anon, authenticated;
-- Aucune lecture directe du détail pour les visiteurs.
REVOKE SELECT ON TABLE public.evaluations FROM anon;