-- À exécuter manuellement par Thomas. Lecture seule : aucune donnée n'est modifiée.
-- Indicateurs de la page /admin/indicateurs : uniquement des totaux, jamais de nom ni d'adresse email.
--
-- Membre : compte existant avec une adresse confirmée (les profils restés après un compte supprimé ne comptent pas).
-- Recherche ouverte : statut 'active' (les recherches réservées ne sont pas listées publiquement).
-- Vente : réservation dont un paiement a été enregistré.
-- Avis donné : avis écrit par un membre ; les avis automatiques sont comptés à part, hors moyenne.

CREATE OR REPLACE FUNCTION public.admin_kpis()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN jsonb_build_object(
    'members_total', (SELECT count(*) FROM auth.users
      WHERE deleted_at IS NULL AND email_confirmed_at IS NOT NULL),
    'members_new_7d', (SELECT count(*) FROM auth.users
      WHERE deleted_at IS NULL AND email_confirmed_at IS NOT NULL AND created_at >= now() - interval '7 days'),
    'members_unconfirmed', (SELECT count(*) FROM auth.users
      WHERE deleted_at IS NULL AND email_confirmed_at IS NULL),
    'searches_total', (SELECT count(*) FROM public.searches),
    'searches_open', (SELECT count(*) FROM public.searches WHERE status = 'active'),
    'proposals_total', (SELECT count(*) FROM public.proposals),
    -- Seules les recherches publiées depuis au moins 72 h entrent dans le taux : les autres peuvent encore recevoir une proposition.
    'searches_72h_eligible', (SELECT count(*) FROM public.searches
      WHERE created_at <= now() - interval '72 hours'),
    'searches_72h_answered', (SELECT count(*) FROM public.searches s
      WHERE s.created_at <= now() - interval '72 hours'
        AND EXISTS (SELECT 1 FROM public.proposals p
          WHERE p.search_id = s.id AND p.created_at <= s.created_at + interval '72 hours')),
    'first_proposal_median_hours', (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY f.hours)
      FROM (
        SELECT extract(epoch FROM (min(p.created_at) - s.created_at)) / 3600 AS hours
          FROM public.searches s
          JOIN public.proposals p ON p.search_id = s.id
         GROUP BY s.id, s.created_at
      ) f),
    'sales_by_status', (SELECT coalesce(jsonb_object_agg(v.payment_status, v.total), '{}'::jsonb)
      FROM (
        SELECT payment_status, count(*) AS total
          FROM public.reservations
         WHERE payment_status IS NOT NULL
           AND payment_status NOT IN ('', 'pending', 'en_attente_paiement')
         GROUP BY payment_status
      ) v),
    'completed_total_paid', (SELECT coalesce(sum(total_buyr_amount), 0) FROM public.reservations
      WHERE payment_status = 'termine'),
    'completed_object_total', (SELECT coalesce(sum(object_price), 0) FROM public.reservations
      WHERE payment_status = 'termine'),
    'reviews_total', (SELECT count(*) FROM public.evaluations WHERE NOT is_automatic),
    'reviews_average', (SELECT round(avg(rating)::numeric, 1) FROM public.evaluations WHERE NOT is_automatic),
    'reviews_automatic', (SELECT count(*) FROM public.evaluations WHERE is_automatic)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_kpis() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_kpis() TO authenticated;
