import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface MyProfile {
  id: string;
  notify_message_emails?: boolean;
  full_name: string | null;
  ship_from_first_name?: string | null;
  ship_from_last_name?: string | null;
  ship_from_street?: string | null;
  ship_from_postal_code?: string | null;
  ship_from_city?: string | null;
  ship_from_phone?: string | null;
  ship_from_email?: string | null;
  ship_from_updated_at?: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  is_findr: boolean;
  is_premium: boolean | null;
  xp_points: number;
  level: number;
  city: string | null;
  stripe_account_id?: string | null;
  stripe_onboarding_complete?: boolean | null;
  negative_balance?: number | null;
  payout_hold?: boolean | null;
  onboarding_goal?: string | null;
  onboarding_dismissed_at?: string | null;
}

/** Profil privé de la personne connectée, lu par `get_my_profile()` (Mon espace et pages du compte). */
export function useMyProfile(userId: string | undefined) {
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const refetch = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.rpc("get_my_profile");
    if (data) setProfile(data as any);
  }, [userId]);
  useEffect(() => { refetch(); }, [refetch]);
  return { profile, refetch };
}
