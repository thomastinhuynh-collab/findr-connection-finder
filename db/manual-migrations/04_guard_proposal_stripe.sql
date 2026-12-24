-- Un findr ne peut créer une proposition que si ses paiements Stripe sont configurés
-- (profiles.stripe_onboarding_complete). S'ajoute à la règle sur les coordonnées d'expédition.
-- Insertion uniquement : aucune proposition existante n'est touchée.
CREATE OR REPLACE FUNCTION public.guard_proposal_stripe()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = NEW.findr_id
      AND p.stripe_onboarding_complete = true
  ) THEN
    RAISE EXCEPTION 'stripe_onboarding_incomplete';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_proposal_stripe() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_proposal_stripe ON public.proposals;
CREATE TRIGGER guard_proposal_stripe
  BEFORE INSERT ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION public.guard_proposal_stripe();
