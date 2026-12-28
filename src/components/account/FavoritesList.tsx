import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import TranslatedContent from "@/components/TranslatedContent";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/fees";

const PAGE_SIZE = 20;

const EmptyState = ({ text }: { text: string }) => {
  const { t } = useTranslation();
  return (
    <div className="py-12 text-center rounded-xl" style={{ border: "1px dashed #D4CCBC", backgroundColor: "#FAF7F2" }}>
      <p className="mb-4 text-sm max-w-md mx-auto" style={{ color: "#374151" }}>{text}</p>
      <Link to="/je-deviens-findr" className="inline-flex items-center min-h-11 text-sm font-semibold underline-offset-4 hover:underline" style={{ color: "#070E42" }}>
        {t("mySpace.tabs.empty.cta")} →
      </Link>
    </div>
  );
};

/** Favoris de la personne connectée, avec « Charger plus ». */
const FavoritesList = ({ userId, columns = 2 }: { userId: string; columns?: 2 | 3 }) => {
  const { t, i18n } = useTranslation();
  const [favorites, setFavorites] = useState<any[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchFavorites = useCallback(async (from = 0, append = false) => {
    if (append) setLoadingMore(true);
    const { data: favData } = await supabase
      .from("favorites")
      .select("search_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    setHasMore((favData?.length ?? 0) === PAGE_SIZE);

    if (favData && favData.length > 0) {
      const searchIds = favData.map((f) => f.search_id);
      const { data: searchesData } = await supabase
        .from("searches")
        .select("id, title, description, category, budget_min, budget_max, urgency, image_url, user_id, source_lang")
        .in("id", searchIds);

      if (searchesData) {
        const userIds = [...new Set(searchesData.map((s) => s.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, city")
          .in("user_id", userIds);

        const cityMap = new Map(profiles?.map((p) => [p.user_id, p.city]) || []);
        const order = new Map(searchIds.map((id, i) => [id, i]));
        const enriched = searchesData
          .map((s) => ({ ...s, city: cityMap.get(s.user_id) || "France" }))
          .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
        setFavorites((prev) => (append ? [...prev, ...enriched] : enriched));
      }
    } else if (!append) {
      setFavorites([]);
    }
    setLoadingMore(false);
  }, [userId]);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  if (favorites.length === 0) return <EmptyState text={t("mySpace.tabs.empty.favorites")} />;
  const three = columns === 3;
  return (
    <div className={three ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" : "grid grid-cols-1 md:grid-cols-2 gap-3"}>
      {favorites.map((search) => (
        <Link key={search.id} to={`/recherche/${search.id}`} className="flex items-center gap-3 rounded-lg p-2 bg-white border hover:shadow-md transition-shadow min-h-[44px]" style={{ borderColor: "#E5E1D8" }}>
          <div className="w-16 h-16 flex-shrink-0 rounded-md overflow-hidden" style={{ backgroundColor: "#F5F0EA" }}>
            {search.image_url && <img src={search.image_url} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" width={64} height={64} />}
          </div>
          <div className="min-w-0">
            <TranslatedContent type="search" id={search.id} title={search.title} description={search.description} sourceLang={search.source_lang}>
              {({ title }) => <p className="font-semibold text-sm line-clamp-2" style={{ color: "#070E42" }}>{title}</p>}
            </TranslatedContent>
            <p className="text-xs mt-0.5" style={{ color: "#4B5563" }}>
              {search.budget_min != null && search.budget_max != null
                ? `${formatPrice(Number(search.budget_min), i18n.language)} – ${formatPrice(Number(search.budget_max), i18n.language)}`
                : t("mySpace.ui.budgetUndefined")}
            </p>
          </div>
        </Link>
      ))}
      {hasMore && (
        <div className={`${three ? "sm:col-span-2 lg:col-span-3" : "md:col-span-2"} flex justify-center pt-1`}>
          <Button variant="outline" size="sm" disabled={loadingMore} onClick={() => fetchFavorites(favorites.length, true)}>
            {loadingMore ? t("common.loading") : t("mySpace.loadMore")}
          </Button>
        </div>
      )}
    </div>
  );
};

export default FavoritesList;
