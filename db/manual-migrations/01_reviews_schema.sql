-- Avis 1/3 : schéma. À exécuter en premier. Aucune ligne existante n'est modifiée.

-- 1. Table evaluations : nouvelles colonnes (toutes facultatives ou avec valeur par défaut)
ALTER TABLE public.evaluations
  ADD COLUMN reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  ADD COLUMN recipient_role text,
  ADD COLUMN criteria jsonb,
  ADD COLUMN low_reason text,
  ADD COLUMN facts jsonb,
  ADD COLUMN item_title text,
  ADD COLUMN is_automatic boolean NOT NULL DEFAULT false,
  ADD COLUMN published_at timestamptz,
  ADD COLUMN reply_text text,
  ADD COLUMN replied_at timestamptz;

ALTER TABLE public.evaluations
  ADD CONSTRAINT evaluations_recipient_role_check CHECK (recipient_role IN ('findr', 'buyr')),
  ADD CONSTRAINT evaluations_low_reason_check
    CHECK (low_reason IN ('not_conform', 'damaged', 'shipping_slow', 'communication', 'other')),
  ADD CONSTRAINT evaluations_comment_length_check CHECK (comment IS NULL OR char_length(comment) <= 500),
  ADD CONSTRAINT evaluations_reply_length_check CHECK (reply_text IS NULL OR char_length(reply_text) <= 300);

CREATE UNIQUE INDEX evaluations_reservation_author_key
  ON public.evaluations (reservation_id, from_user_id)
  WHERE reservation_id IS NOT NULL;

-- 2. Table reservations : fenêtre des avis
ALTER TABLE public.reservations
  ADD COLUMN reviews_opened_at timestamptz,
  ADD COLUMN reviews_reminded_at timestamptz,
  ADD COLUMN reviews_closed_at timestamptz;

CREATE INDEX reservations_reviews_open_idx
  ON public.reservations (reviews_opened_at)
  WHERE reviews_opened_at IS NOT NULL AND reviews_closed_at IS NULL;

-- Ces trois dates appartiennent au serveur : un buyr ou un findr ne peut pas les écrire lui-même.
CREATE FUNCTION public.guard_review_window()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.reviews_opened_at IS NOT NULL OR NEW.reviews_reminded_at IS NOT NULL
        OR NEW.reviews_closed_at IS NOT NULL THEN
        RAISE EXCEPTION 'review_window_server_only';
      END IF;
    ELSIF NEW.reviews_opened_at IS DISTINCT FROM OLD.reviews_opened_at
      OR NEW.reviews_reminded_at IS DISTINCT FROM OLD.reviews_reminded_at
      OR NEW.reviews_closed_at IS DISTINCT FROM OLD.reviews_closed_at THEN
      RAISE EXCEPTION 'review_window_server_only';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_reservation_review_window
  BEFORE INSERT OR UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_window();

-- 3. Signalements d'avis : aucune lecture ni écriture directe, tout passe par report_evaluation
CREATE TABLE public.review_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id uuid NOT NULL REFERENCES public.evaluations(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (evaluation_id, reporter_id)
);
CREATE INDEX review_reports_reporter_id_idx ON public.review_reports (reporter_id);
REVOKE ALL ON public.review_reports FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.review_reports TO service_role;
ALTER TABLE public.review_reports ENABLE ROW LEVEL SECURITY;

-- 4. Droits d'accès sur evaluations : plus aucune écriture directe, lecture limitée aux avis publiés
DROP POLICY IF EXISTS "Users can create evaluations" ON public.evaluations;
REVOKE INSERT ON public.evaluations FROM authenticated, anon;

DROP POLICY IF EXISTS "Authenticated users can view evaluations" ON public.evaluations;
CREATE POLICY "Published, legacy or own evaluations are visible"
  ON public.evaluations FOR SELECT TO authenticated
  USING (
    published_at IS NOT NULL
    OR reservation_id IS NULL
    OR from_user_id = (SELECT auth.uid())
  );
REVOKE SELECT ON public.evaluations FROM anon;
