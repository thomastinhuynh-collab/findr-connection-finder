ALTER TABLE public.profiles
  ADD COLUMN ship_from_phone text,
  ADD COLUMN ship_from_email text;

COMMENT ON COLUMN public.profiles.ship_from_phone IS 'Private. Sender phone used only to create shipping labels; shared with the buyr only through reservations.ship_from after payment.';
COMMENT ON COLUMN public.profiles.ship_from_email IS 'Private. Sender email used only to create shipping labels; shared with the buyr only through reservations.ship_from after payment.';

CREATE FUNCTION public.update_ship_from(_first_name text, _last_name text, _street text, _postal_code text, _city text, _phone text, _email text, _country text DEFAULT 'FR')
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_name_re text := '^[[:alpha:]][[:alpha:][:space:]''’-]{1,59}$';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  _first_name := btrim(coalesce(_first_name, ''));
  _last_name := btrim(coalesce(_last_name, ''));
  _street := btrim(coalesce(_street, ''));
  _postal_code := btrim(coalesce(_postal_code, ''));
  _city := btrim(coalesce(_city, ''));
  _country := upper(btrim(coalesce(_country, 'FR')));
  _phone := regexp_replace(coalesce(_phone, ''), '[[:space:].-]', '', 'g');
  IF _phone ~ '^\+33' THEN _phone := '0' || substr(_phone, 4); END IF;
  _email := lower(btrim(coalesce(_email, '')));
  IF _first_name !~ v_name_re THEN RAISE EXCEPTION 'invalid_first_name'; END IF;
  IF _last_name !~ v_name_re THEN RAISE EXCEPTION 'invalid_last_name'; END IF;
  IF char_length(_street) < 3 OR char_length(_street) > 120 THEN RAISE EXCEPTION 'invalid_street'; END IF;
  IF _postal_code !~ '^[0-9]{5}$' THEN RAISE EXCEPTION 'invalid_postal_code'; END IF;
  IF char_length(_city) < 2 OR char_length(_city) > 80 THEN RAISE EXCEPTION 'invalid_city'; END IF;
  IF _country <> 'FR' THEN RAISE EXCEPTION 'invalid_country'; END IF;
  IF _phone !~ '^0[1-9][0-9]{8}$' THEN RAISE EXCEPTION 'invalid_phone'; END IF;
  IF char_length(_email) > 254 OR _email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:].]{2,}$' THEN RAISE EXCEPTION 'invalid_email'; END IF;
  UPDATE public.profiles SET
    ship_from_first_name = _first_name, ship_from_last_name = _last_name,
    ship_from_street = _street, ship_from_postal_code = _postal_code,
    ship_from_city = _city, ship_from_country = _country,
    ship_from_phone = _phone, ship_from_email = _email, ship_from_updated_at = now()
  WHERE user_id = v_uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile_not_found'; END IF;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.update_ship_from(text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_ship_from(text, text, text, text, text, text, text, text) TO authenticated;

COMMENT ON FUNCTION public.update_ship_from(text, text, text, text, text, text) IS 'DEPRECATED: replaced by the version taking _phone and _email; kept only for clients not yet republished.';