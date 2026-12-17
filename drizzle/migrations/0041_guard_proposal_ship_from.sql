CREATE OR REPLACE FUNCTION public.guard_proposal_ship_from()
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
      AND coalesce(btrim(p.ship_from_first_name), '') <> ''
      AND coalesce(btrim(p.ship_from_last_name), '') <> ''
      AND coalesce(btrim(p.ship_from_street), '') <> ''
      AND coalesce(btrim(p.ship_from_postal_code), '') <> ''
      AND coalesce(btrim(p.ship_from_city), '') <> ''
      AND coalesce(btrim(p.ship_from_phone), '') <> ''
      AND coalesce(btrim(p.ship_from_email), '') <> ''
  ) THEN
    RAISE EXCEPTION 'ship_from_incomplete';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_proposal_ship_from() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_proposal_ship_from ON public.proposals;
CREATE TRIGGER guard_proposal_ship_from
  BEFORE INSERT ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION public.guard_proposal_ship_from();