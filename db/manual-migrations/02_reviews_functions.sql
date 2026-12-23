-- Avis 2/3 : fonctions. À exécuter après 01_reviews_schema.sql.

-- Faits mesurés d'une vente, en jours entiers ; une clé non calculable est omise. Aucun montant.
CREATE FUNCTION public.review_facts(r public.reservations)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'label_days', CASE WHEN r.accepted_at IS NOT NULL AND r.label_provided_at IS NOT NULL
      THEN greatest(0, floor(extract(epoch FROM (r.label_provided_at - r.accepted_at)) / 86400))::int END,
    'ship_days', CASE WHEN r.shipped_at IS NOT NULL AND coalesce(r.label_provided_at, r.accepted_at) IS NOT NULL
      THEN greatest(0, floor(extract(epoch FROM (r.shipped_at - coalesce(r.label_provided_at, r.accepted_at))) / 86400))::int END,
    -- Même règle que scanDeadlineAt : 7 jours après l'envoi de l'étiquette.
    'on_time', CASE WHEN r.shipped_at IS NOT NULL AND r.label_provided_at IS NOT NULL
      THEN r.shipped_at <= r.label_provided_at + interval '7 days' END,
    'receipt_days', CASE WHEN r.delivered_at IS NOT NULL AND r.reviews_opened_at IS NOT NULL
      THEN greatest(0, floor(extract(epoch FROM (r.reviews_opened_at - r.delivered_at)) / 86400))::int END
  ));
$$;

-- Titre de l'objet au moment de la vente (proposition, sinon recherche), sans le prix.
CREATE FUNCTION public.review_item_title(r public.reservations)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT p.title FROM public.proposals p WHERE p.id = r.proposal_id),
    (SELECT s.title FROM public.searches s WHERE s.id = r.search_id)
  );
$$;

-- Publie tous les avis encore masqués d'une vente, prévient chaque destinataire et ferme la fenêtre.
CREATE FUNCTION public.review_publish(p_reservation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  WITH published AS (
    UPDATE public.evaluations
       SET published_at = now()
     WHERE reservation_id = p_reservation_id AND published_at IS NULL
     RETURNING to_user_id
  )
  INSERT INTO public.notifications (user_id, type, title, message, link)
  SELECT to_user_id, 'review_received', 'Tu as reçu un avis',
         'Un nouvel avis est visible sur ton profil.',
         '/profil/' || to_user_id || '/evaluations'
    FROM published;

  UPDATE public.reservations
     SET reviews_closed_at = now()
   WHERE id = p_reservation_id AND reviews_closed_at IS NULL;
END;
$$;

-- 1. Donner ou corriger son avis tant qu'il n'est pas publié.
CREATE FUNCTION public.submit_evaluation(
  p_reservation_id uuid,
  p_rating int,
  p_criteria jsonb,
  p_low_reason text,
  p_comment text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res public.reservations%ROWTYPE;
  v_to uuid;
  v_role text;
  v_allowed text[];
  v_criteria jsonb;
  v_reason text;
  v_comment text;
  v_existing public.evaluations%ROWTYPE;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  -- Verrou sur la vente : deux avis simultanés sont traités l'un après l'autre.
  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND OR (v_uid <> v_res.buyr_id AND v_uid <> v_res.findr_id) THEN
    RAISE EXCEPTION 'not_participant';
  END IF;

  IF v_uid = v_res.buyr_id THEN
    v_to := v_res.findr_id;
    v_role := 'findr';
    v_allowed := ARRAY['conformity', 'packaging', 'communication'];
  ELSE
    v_to := v_res.buyr_id;
    v_role := 'buyr';
    v_allowed := ARRAY['communication', 'reactivity', 'clarity'];
  END IF;

  IF v_res.dispute_open OR v_res.dispute_status IS NOT NULL THEN
    RAISE EXCEPTION 'review_dispute';
  END IF;
  IF v_res.reviews_opened_at IS NULL THEN
    RAISE EXCEPTION 'reviews_not_open';
  END IF;
  IF now() >= v_res.reviews_opened_at + interval '72 hours' THEN
    RAISE EXCEPTION 'review_window_closed';
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'invalid_rating';
  END IF;

  IF p_rating <= 3 THEN
    v_reason := nullif(btrim(coalesce(p_low_reason, '')), '');
    IF v_reason IS NULL THEN
      RAISE EXCEPTION 'low_reason_required';
    END IF;
    IF v_reason NOT IN ('not_conform', 'damaged', 'shipping_slow', 'communication', 'other') THEN
      RAISE EXCEPTION 'invalid_low_reason';
    END IF;
  END IF;

  v_comment := nullif(btrim(coalesce(p_comment, '')), '');
  IF char_length(v_comment) > 500 THEN
    RAISE EXCEPTION 'comment_too_long';
  END IF;

  -- Critères : seules les clés de ce sens, valeurs entières de 1 à 5 ; sinon rien n'est enregistré.
  IF p_criteria IS NOT NULL AND jsonb_typeof(p_criteria) = 'object' AND p_criteria <> '{}'::jsonb
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_criteria) e
       WHERE NOT (e.key = ANY (v_allowed))
          OR jsonb_typeof(e.value) <> 'number'
          OR e.value::text !~ '^[1-5]$'
    ) THEN
    v_criteria := p_criteria;
  END IF;

  SELECT * INTO v_existing FROM public.evaluations
   WHERE reservation_id = p_reservation_id AND from_user_id = v_uid;

  IF FOUND THEN
    IF v_existing.published_at IS NOT NULL THEN
      RAISE EXCEPTION 'review_already_published';
    END IF;
    UPDATE public.evaluations
       SET rating = p_rating, criteria = v_criteria, low_reason = v_reason, comment = v_comment
     WHERE id = v_existing.id;
    v_id := v_existing.id;
  ELSE
    INSERT INTO public.evaluations (
      from_user_id, to_user_id, search_id, reservation_id, recipient_role,
      rating, criteria, low_reason, comment, item_title, facts
    ) VALUES (
      v_uid, v_to, v_res.search_id, v_res.id, v_role,
      p_rating, v_criteria, v_reason, v_comment,
      public.review_item_title(v_res), public.review_facts(v_res)
    )
    RETURNING id INTO v_id;
  END IF;

  -- Publication simultanée dès que les deux avis existent.
  IF EXISTS (
    SELECT 1 FROM public.evaluations
     WHERE reservation_id = p_reservation_id AND from_user_id = v_to
  ) THEN
    PERFORM public.review_publish(p_reservation_id);
  END IF;

  RETURN v_id;
END;
$$;

-- 2. Répondre une seule fois à un avis reçu.
CREATE FUNCTION public.reply_to_evaluation(p_evaluation_id uuid, p_text text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_eval public.evaluations%ROWTYPE;
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  SELECT * INTO v_eval FROM public.evaluations WHERE id = p_evaluation_id FOR UPDATE;
  IF NOT FOUND OR (v_eval.published_at IS NULL AND v_eval.reservation_id IS NOT NULL) THEN
    RAISE EXCEPTION 'review_not_found';
  END IF;
  IF v_eval.to_user_id <> v_uid THEN
    RAISE EXCEPTION 'not_recipient';
  END IF;
  IF v_eval.is_automatic THEN
    RAISE EXCEPTION 'automatic_review';
  END IF;
  IF v_eval.reply_text IS NOT NULL THEN
    RAISE EXCEPTION 'already_replied';
  END IF;
  IF v_text IS NULL THEN
    RAISE EXCEPTION 'reply_required';
  END IF;
  IF char_length(v_text) > 300 THEN
    RAISE EXCEPTION 'reply_too_long';
  END IF;
  UPDATE public.evaluations SET reply_text = v_text, replied_at = now() WHERE id = v_eval.id;
END;
$$;

-- 3. Signaler un avis publié, une seule fois par personne.
CREATE FUNCTION public.report_evaluation(p_evaluation_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_eval public.evaluations%ROWTYPE;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  SELECT * INTO v_eval FROM public.evaluations WHERE id = p_evaluation_id;
  IF NOT FOUND OR (v_eval.published_at IS NULL AND v_eval.reservation_id IS NOT NULL) THEN
    RAISE EXCEPTION 'review_not_found';
  END IF;
  IF v_eval.from_user_id = v_uid THEN
    RAISE EXCEPTION 'own_review';
  END IF;
  IF v_reason IS NULL THEN
    RAISE EXCEPTION 'reason_required';
  END IF;
  IF char_length(v_reason) > 300 THEN
    RAISE EXCEPTION 'reason_too_long';
  END IF;
  BEGIN
    INSERT INTO public.review_reports (evaluation_id, reporter_id, reason)
    VALUES (v_eval.id, v_uid, v_reason);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_reported';
  END;
END;
$$;

-- 4. Moyenne et nombre d'avis visibles d'une personne (publiés ou anciens).
CREATE FUNCTION public.get_rating_summary(p_user_id uuid)
RETURNS TABLE(average numeric, total int, as_findr int, as_buyr int)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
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

-- 5. Fin des 72 h (tâche planifiée uniquement) : avis automatiques de 5 étoiles, puis publication.
CREATE FUNCTION public.close_review_window(p_reservation_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_res public.reservations%ROWTYPE;
BEGIN
  SELECT * INTO v_res FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND OR v_res.reviews_opened_at IS NULL OR v_res.reviews_closed_at IS NOT NULL THEN
    RETURN 'skipped';
  END IF;
  IF v_res.dispute_open OR v_res.dispute_status IS NOT NULL THEN
    RETURN 'dispute';
  END IF;
  IF now() < v_res.reviews_opened_at + interval '72 hours' THEN
    RETURN 'too_early';
  END IF;

  INSERT INTO public.evaluations (
    from_user_id, to_user_id, search_id, reservation_id, recipient_role,
    rating, is_automatic, item_title, facts
  )
  SELECT pair.author, pair.recipient, v_res.search_id, v_res.id, pair.recipient_role,
         5, true, public.review_item_title(v_res), public.review_facts(v_res)
    FROM (VALUES
      (v_res.buyr_id, v_res.findr_id, 'findr'),
      (v_res.findr_id, v_res.buyr_id, 'buyr')
    ) AS pair(author, recipient, recipient_role)
   WHERE NOT EXISTS (
     SELECT 1 FROM public.evaluations e
      WHERE e.reservation_id = v_res.id AND e.from_user_id = pair.author
   );

  PERFORM public.review_publish(v_res.id);
  RETURN 'closed';
END;
$$;

-- Droits : les fonctions internes ne sont appelables que par le serveur.
REVOKE EXECUTE ON FUNCTION public.review_facts(public.reservations) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.review_item_title(public.reservations) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.review_publish(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.close_review_window(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_review_window(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.submit_evaluation(uuid, int, jsonb, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reply_to_evaluation(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.report_evaluation(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_rating_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_evaluation(uuid, int, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reply_to_evaluation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_evaluation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_rating_summary(uuid) TO authenticated;
