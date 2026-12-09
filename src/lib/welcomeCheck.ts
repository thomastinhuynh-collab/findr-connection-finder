import { supabase } from "@/integrations/supabase/client";
import { isRecentAccount, shouldShowWelcome } from "@/lib/onboarding";

/** Vrai si ce compte doit voir l'écran de bienvenue ; un compte de plus de 24 h ne déclenche aucune lecture. */
export async function needsWelcome(user: { created_at?: string | null }): Promise<boolean> {
  if (!isRecentAccount(user.created_at)) return false;
  const { data, error } = await supabase.rpc("get_my_profile");
  if (error || !data) return false;
  const p = data as { onboarding_goal?: string | null; onboarding_dismissed_at?: string | null };
  return shouldShowWelcome({ createdAt: user.created_at, goal: p.onboarding_goal, dismissedAt: p.onboarding_dismissed_at });
}
