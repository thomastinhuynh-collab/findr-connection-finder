ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS message_digest_mode text NOT NULL DEFAULT 'off';
ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_message_digest_mode_check CHECK (message_digest_mode IN ('off','test','all'));

CREATE TABLE public.message_digest_test_recipients (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND position('@' in email) > 1),
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.message_digest_test_recipients FROM anon, authenticated;
GRANT ALL ON public.message_digest_test_recipients TO service_role;
ALTER TABLE public.message_digest_test_recipients ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.message_digest_test_recipients IS 'Server-only allowlist used when app_settings.message_digest_mode = test. Filled manually by the owner.';