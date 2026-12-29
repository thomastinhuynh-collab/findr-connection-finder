import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const KEYWORD_ALERT_LIMIT = 10;

export interface KeywordAlert {
  id: string;
  keyword: string | null;
  category: string | null;
  subcategory: string | null;
  created_at: string;
}

export type AlertErrorCode =
  | "unauthenticated"
  | "needsTarget"
  | "tooShort"
  | "limit"
  | "duplicate"
  | "error";

const normalize = (value: string | null | undefined): string => (value ?? "").trim();

/**
 * Alertes du membre : chacune cible un mot-clé, une catégorie, ou les deux.
 * Les règles de fond (au moins une cible, mot-clé d'au moins 2 caractères, 10 maximum)
 * sont contrôlées en base par `enforce_keyword_alert_limit()`.
 */
export const useKeywordAlerts = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<KeywordAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchAlerts = useCallback(async () => {
    if (!user) {
      setAlerts([]);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("keyword_alerts")
      .select("id, keyword, category, subcategory, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setAlerts((data ?? []) as unknown as KeywordAlert[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  /** Returns an error code, or null on success. */
  const addAlert = useCallback(
    async (
      rawKeyword: string,
      rawCategory: string | null = null,
      rawSubcategory: string | null = null,
    ): Promise<null | AlertErrorCode> => {
      if (!user) return "unauthenticated";

      const keyword = normalize(rawKeyword);
      const category = normalize(rawCategory) || null;
      // Une sous-catégorie n'a de sens qu'avec sa catégorie.
      const subcategory = category ? normalize(rawSubcategory) || null : null;

      if (!keyword && !category) return "needsTarget";
      if (keyword && keyword.length < 2) return "tooShort";
      if (alerts.length >= KEYWORD_ALERT_LIMIT) return "limit";

      const isSame = (a: KeywordAlert) =>
        normalize(a.keyword) === keyword &&
        normalize(a.category) === (category ?? "") &&
        normalize(a.subcategory) === (subcategory ?? "");
      if (alerts.some(isSame)) return "duplicate";

      setSaving(true);
      // `category` et `subcategory` arrivent avec la migration manuelle 09 : les types générés
      // ne les connaissent qu'après son exécution, d'où la lecture explicite du résultat.
      const { data, error } = (await supabase
        .from("keyword_alerts")
        .insert({ user_id: user.id, keyword: keyword || null, category, subcategory } as any)
        .select("id, keyword, category, subcategory, created_at")
        .single()) as unknown as { data: KeywordAlert | null; error: { message: string } | null };
      setSaving(false);

      if (error) {
        const msg = error.message || "";
        if (msg.includes("keyword_alert_limit_reached")) return "limit";
        if (msg.includes("keyword_too_short")) return "tooShort";
        if (msg.includes("alert_needs_target")) return "needsTarget";
        if (msg.includes("duplicate key")) return "duplicate";
        return "error";
      }
      if (data) setAlerts((cur) => [data, ...cur]);
      return null;
    },
    [user, alerts],
  );

  const removeAlert = useCallback(async (id: string) => {
    const { error } = await supabase.from("keyword_alerts").delete().eq("id", id);
    if (!error) setAlerts((cur) => cur.filter((a) => a.id !== id));
    return !error;
  }, []);

  return {
    alerts,
    loading,
    saving,
    limit: KEYWORD_ALERT_LIMIT,
    limitReached: alerts.length >= KEYWORD_ALERT_LIMIT,
    addAlert,
    removeAlert,
    refetch: fetchAlerts,
  };
};
