-- À exécuter manuellement par Thomas. Aucune ligne existante n'est modifiée.
-- Journal des demandes d'export : une seule exportation par utilisateur et par 24 h.
-- La table n'est lisible que par la fonction serveur (clé de service) : aucune policy, donc aucun accès navigateur.

CREATE TABLE IF NOT EXISTS public.data_export_requests (
  user_id uuid NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS data_export_requests_user_requested_idx
  ON public.data_export_requests (user_id, requested_at desc);

GRANT ALL ON public.data_export_requests TO service_role;

ALTER TABLE public.data_export_requests ENABLE ROW LEVEL SECURITY;
