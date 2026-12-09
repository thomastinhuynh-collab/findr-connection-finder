ALTER TABLE public.profiles
  ADD COLUMN onboarding_goal text,
  ADD COLUMN onboarding_dismissed_at timestamptz;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_onboarding_goal_check
  CHECK (onboarding_goal IS NULL OR onboarding_goal IN ('buyr', 'findr', 'both'));

-- Les droits de profiles sont accordés colonne par colonne : sans ceci, personne ne pourrait enregistrer son choix.
-- La politique « Users can update their own profile » (inchangée) limite l'écriture à son propre profil.
GRANT UPDATE (onboarding_goal, onboarding_dismissed_at) ON public.profiles TO authenticated;