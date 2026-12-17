CREATE OR REPLACE FUNCTION public.guard_proposal_price_range()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_min integer;
  v_max integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.proposed_price IS NOT DISTINCT FROM OLD.proposed_price THEN RETURN NEW; END IF;
  SELECT budget_min, budget_max INTO v_min, v_max FROM public.searches WHERE id = NEW.search_id;
  IF (v_min IS NOT NULL AND NEW.proposed_price < v_min * 0.8)
     OR (v_max IS NOT NULL AND NEW.proposed_price > v_max * 1.2) THEN
    RAISE EXCEPTION 'proposal_price_out_of_range';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_proposal_price_range() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_proposal_price_range ON public.proposals;
CREATE TRIGGER guard_proposal_price_range
  BEFORE INSERT OR UPDATE ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION public.guard_proposal_price_range();