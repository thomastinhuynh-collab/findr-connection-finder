import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface RatingSummary {
  average: number | null;
  count: number;
  asFindr: number;
  asBuyr: number;
}

/**
 * Note d'une personne, calculée par le serveur (`get_rating_summary`).
 * La fonction est réservée aux personnes connectées : sans session, aucune valeur n'est renvoyée.
 */
export function useRatingSummary(userId?: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["rating-summary", userId],
    enabled: !!user && !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<RatingSummary> => {
      const { data, error } = await supabase.rpc("get_rating_summary", { p_user_id: userId as string });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return {
        average: row?.average == null ? null : Number(row.average),
        count: row?.total ?? 0,
        asFindr: row?.as_findr ?? 0,
        asBuyr: row?.as_buyr ?? 0,
      };
    },
  });
}
