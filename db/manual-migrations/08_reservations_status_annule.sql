BEGIN;
ALTER TABLE public.reservations DROP CONSTRAINT valid_status;
ALTER TABLE public.reservations ADD CONSTRAINT valid_status
  CHECK (status = ANY (ARRAY['pending','approved','rejected','expired','cancelled','annule']::text[]));
COMMIT;
