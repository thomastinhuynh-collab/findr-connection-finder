-- À exécuter manuellement par Thomas. Aucune ligne existante n'est modifiée.
-- platform_fee n'existe pas : frais réels = buyr_fee et findr_fee.
CREATE OR REPLACE FUNCTION public.guard_reservation_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NEW.buyr_id IS DISTINCT FROM OLD.buyr_id
    OR NEW.findr_id IS DISTINCT FROM OLD.findr_id
    OR NEW.search_id IS DISTINCT FROM OLD.search_id
    OR NEW.proposal_id IS DISTINCT FROM OLD.proposal_id
    OR NEW.object_price IS DISTINCT FROM OLD.object_price
    OR NEW.buyr_fee IS DISTINCT FROM OLD.buyr_fee
    OR NEW.findr_fee IS DISTINCT FROM OLD.findr_fee
    OR NEW.total_buyr_amount IS DISTINCT FROM OLD.total_buyr_amount
    OR NEW.findr_payout_amount IS DISTINCT FROM OLD.findr_payout_amount
    OR NEW.stripe_payment_intent_id IS DISTINCT FROM OLD.stripe_payment_intent_id
    OR NEW.stripe_transfer_id IS DISTINCT FROM OLD.stripe_transfer_id
    OR NEW.accepted_at IS DISTINCT FROM OLD.accepted_at
    OR NEW.ship_from IS DISTINCT FROM OLD.ship_from
    OR NEW.label_provided_at IS DISTINCT FROM OLD.label_provided_at
    OR NEW.label_path IS DISTINCT FROM OLD.label_path
    OR NEW.label_carrier IS DISTINCT FROM OLD.label_carrier
    OR NEW.label_tracking_number IS DISTINCT FROM OLD.label_tracking_number
    OR NEW.label_deadline_at IS DISTINCT FROM OLD.label_deadline_at
    OR NEW.label_rejected_at IS DISTINCT FROM OLD.label_rejected_at
    OR NEW.label_rejection_count IS DISTINCT FROM OLD.label_rejection_count
    OR NEW.label_reminder_24h_at IS DISTINCT FROM OLD.label_reminder_24h_at
    OR NEW.label_reminder_48h_at IS DISTINCT FROM OLD.label_reminder_48h_at
    OR NEW.reviews_opened_at IS DISTINCT FROM OLD.reviews_opened_at
    OR NEW.reviews_reminded_at IS DISTINCT FROM OLD.reviews_reminded_at
    OR NEW.reviews_closed_at IS DISTINCT FROM OLD.reviews_closed_at
    OR NEW.dispute_resolution_type IS DISTINCT FROM OLD.dispute_resolution_type
    OR NEW.dispute_resolution_notes IS DISTINCT FROM OLD.dispute_resolution_notes
    OR NEW.dispute_resolved_at IS DISTINCT FROM OLD.dispute_resolved_at THEN
    RAISE EXCEPTION 'reservation_server_only';
  END IF;
  -- Une ouverture est permise, jamais une fermeture ni une résolution côté navigateur.
  IF (OLD.dispute_open = true AND NEW.dispute_open IS DISTINCT FROM OLD.dispute_open)
    OR (NEW.dispute_status IS DISTINCT FROM OLD.dispute_status AND NOT (
      OLD.dispute_open = false AND NEW.dispute_open = true
      AND (OLD.dispute_status IS NULL OR OLD.dispute_status = 'aucun')
      AND NEW.dispute_status = 'ouvert'
    ))
    OR (OLD.dispute_open = false AND NEW.dispute_open = true AND NOT (
      (OLD.dispute_status IS NULL OR OLD.dispute_status = 'aucun')
      AND NEW.dispute_status IS NOT DISTINCT FROM 'ouvert'
    )) THEN
    RAISE EXCEPTION 'reservation_server_only';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_reservation_sensitive_columns() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_reservation_sensitive_columns ON public.reservations;
CREATE TRIGGER guard_reservation_sensitive_columns
  BEFORE UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.guard_reservation_sensitive_columns();

-- Vérification après exécution :
-- SELECT tgname, pg_get_triggerdef(oid) FROM pg_trigger
-- WHERE tgrelid = 'public.reservations'::regclass
-- AND tgname = 'guard_reservation_sensitive_columns';
