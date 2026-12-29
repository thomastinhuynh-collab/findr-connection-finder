import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useKeywordAlerts, type KeywordAlert } from "@/hooks/useKeywordAlerts";
import { CATEGORIES } from "@/lib/categories";
import { searchesForAlerts, type SearchCandidate } from "@/lib/alertMatching";

const NAVY = "#070E42";
const GOLD = "#D9BB87";
const MUTED = "#6B7280";
const NONE = "__none__";

/** Fenêtre de l'aperçu « cette alerte aurait déclenché N recherches ». */
const PREVIEW_DAYS = 30;

const labelFor = (alert: KeywordAlert): string => {
  const parts = [alert.keyword, alert.category, alert.subcategory].filter(
    (part): part is string => !!part && part.trim() !== "",
  );
  return parts.join(" · ");
};

/** Alertes du membre : mot-clé, catégorie, ou les deux, avec un aperçu du nombre de recherches touchées. */
const KeywordAlertsPanel = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { alerts, loading, saving, limit, limitReached, addAlert, removeAlert } = useKeywordAlerts();

  const [value, setValue] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [recentSearches, setRecentSearches] = useState<SearchCandidate[]>([]);

  // Une seule lecture des recherches des 30 derniers jours ; l'aperçu se calcule ensuite ici.
  useEffect(() => {
    let active = true;
    const since = new Date(Date.now() - PREVIEW_DAYS * 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from("searches")
      .select("id, title, description, category, subcategory, user_id")
      .eq("status", "active")
      .gte("created_at", since)
      .then(({ data }) => {
        if (active) setRecentSearches((data ?? []) as SearchCandidate[]);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeCategories = useMemo(() => CATEGORIES.filter((c) => c.status === "active"), []);
  const subcategories = useMemo(
    () => activeCategories.find((c) => c.slug === category)?.subcategories ?? [],
    [activeCategories, category],
  );

  const previewFor = (alert: KeywordAlert) =>
    searchesForAlerts([alert], recentSearches, user?.id ?? "").length;

  const handleAdd = async () => {
    const result = await addAlert(value, category || null, subcategory || null);
    if (result === null) {
      setValue("");
      setCategory("");
      setSubcategory("");
      toast({ title: t("keywordAlerts.added") });
      return;
    }
    toast({
      title: t("common.error"),
      description: t(`keywordAlerts.errors.${result}`),
      variant: "destructive",
    });
  };

  const handleRemove = async (id: string) => {
    const ok = await removeAlert(id);
    toast(
      ok
        ? { title: t("keywordAlerts.removed") }
        : { title: t("common.error"), description: t("keywordAlerts.errors.error"), variant: "destructive" },
    );
  };

  const canAdd = !limitReached && !saving && (value.trim().length >= 2 || !!category);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm" style={{ color: MUTED }}>
          {t("keywordAlerts.intro")}
        </p>
        <p className="text-xs mt-1" style={{ color: NAVY, fontWeight: 600 }}>
          {t("keywordAlerts.counter", { count: alerts.length, limit })}
        </p>
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (canAdd) handleAdd();
        }}
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t("keywordAlerts.placeholder")}
            maxLength={60}
            className="h-11"
            disabled={limitReached}
            style={{ borderColor: "#E5E1D8" }}
          />
          <Button
            type="submit"
            size="sm"
            className="min-h-11"
            disabled={!canAdd}
            style={{ backgroundColor: GOLD, color: NAVY }}
          >
            <span style={{ fontSize: 15, marginRight: 6, lineHeight: 1 }}>+</span>
            {saving ? t("common.saving") : t("keywordAlerts.add")}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="alert-category" className="text-xs" style={{ color: MUTED }}>
              {t("keywordAlerts.categoryLabel")}
            </Label>
            <Select
              value={category || NONE}
              onValueChange={(next) => {
                setCategory(next === NONE ? "" : next);
                setSubcategory("");
              }}
            >
              <SelectTrigger id="alert-category" className="h-11" style={{ borderColor: "#E5E1D8" }}>
                <SelectValue placeholder={t("keywordAlerts.allCategories")} />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                <SelectItem value={NONE}>{t("keywordAlerts.allCategories")}</SelectItem>
                {activeCategories.map((cat) => (
                  <SelectItem key={cat.slug} value={cat.slug}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {category && subcategories.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="alert-subcategory" className="text-xs" style={{ color: MUTED }}>
                {t("keywordAlerts.subcategoryLabel")}
              </Label>
              <Select
                value={subcategory || NONE}
                onValueChange={(next) => setSubcategory(next === NONE ? "" : next)}
              >
                <SelectTrigger id="alert-subcategory" className="h-11" style={{ borderColor: "#E5E1D8" }}>
                  <SelectValue placeholder={t("keywordAlerts.allSubcategories")} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value={NONE}>{t("keywordAlerts.allSubcategories")}</SelectItem>
                  {subcategories.map((sub) => (
                    <SelectItem key={sub.name} value={sub.name}>
                      {sub.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <p className="text-xs" style={{ color: MUTED }}>
          {t("keywordAlerts.keywordOrCategory")}
        </p>
      </form>

      {limitReached && (
        <p className="text-xs" style={{ color: "#B45309" }}>
          {t("keywordAlerts.limitReached", { limit })}
        </p>
      )}

      {loading ? (
        <p className="text-sm" style={{ color: MUTED }}>
          {t("common.loading")}
        </p>
      ) : alerts.length === 0 ? (
        <p className="text-sm py-6 text-center" style={{ color: MUTED }}>
          {t("keywordAlerts.empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="flex items-center justify-between gap-3 rounded-xl px-3 py-2"
              style={{ backgroundColor: "#F5F0EA", border: "1px solid #E5E1D8" }}
            >
              <div className="min-w-0">
                <p className="text-sm truncate" style={{ color: NAVY }}>
                  {labelFor(alert)}
                </p>
                <p className="text-xs" style={{ color: MUTED }}>
                  {t("keywordAlerts.preview", { count: previewFor(alert) })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(alert.id)}
                aria-label={t("keywordAlerts.remove", { keyword: labelFor(alert) })}
                className="shrink-0 leading-none hover:opacity-70 inline-flex items-center justify-center min-w-[32px] min-h-[32px]"
                style={{ color: MUTED, fontSize: 16 }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default KeywordAlertsPanel;
