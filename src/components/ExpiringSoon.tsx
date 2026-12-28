import { useState, useEffect } from "react";
import CategoryGlyph from "@/components/CategoryGlyph";
import { useNavigate } from "react-router-dom";
import { Clock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import FavoriteButton from "@/components/FavoriteButton";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import TranslatedContent from "@/components/TranslatedContent";
import ContainedPhoto from "@/components/ContainedPhoto";
import { activateOnKeyDown } from "@/lib/keyboardActivate";

interface SearchData {
  id: string;
  title: string;
  category: string;
  budget_min: number | null;
  budget_max: number | null;
  deadline: string;
  image_url: string | null;
  image_urls: string[] | null;
  user_id: string;
  created_at: string;
  source_lang?: string | null;
}

interface ProfileData {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
}

const getDeadlineBadge = (deadline: string, t: TFunction) => {
  const days = Math.round((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const label = t("card.daysLeft", { count: days });
  return { label, bg: "rgba(239,83,80,0.95)", color: "#fff" };
};

const ExpiringSoon = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searches, setSearches] = useState<SearchData[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileData>>({});
  const [proposalCounts, setProposalCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const nowIso = new Date().toISOString();
      const maxIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("searches")
        .select("id, title, category, budget_min, budget_max, deadline, image_url, image_urls, user_id, created_at, source_lang")
        .eq("status", "active")
        .not("deadline", "is", null)
        .gt("deadline", nowIso)
        .lt("deadline", maxIso)
        .order("deadline", { ascending: true })
        .limit(5);

      const items = (data || []) as SearchData[];
      setSearches(items);

      if (items.length > 0) {
        const userIds = [...new Set(items.map(s => s.user_id))];
        const searchIds = items.map(s => s.id);
        const [profilesRes, proposalsRes] = await Promise.all([
          supabase.from("profiles").select("user_id, full_name, avatar_url, city").in("user_id", userIds),
          supabase.from("proposals").select("search_id").in("search_id", searchIds).neq("status", "withdrawn"),
        ]);
        if (profilesRes.data) {
          const map: Record<string, ProfileData> = {};
          profilesRes.data.forEach(p => { map[p.user_id] = p as ProfileData; });
          setProfiles(map);
        }
        if (proposalsRes.data) {
          const counts: Record<string, number> = {};
          proposalsRes.data.forEach(p => { counts[p.search_id] = (counts[p.search_id] || 0) + 1; });
          setProposalCounts(counts);
        }
      }
      setLoading(false);
    };
    load();
  }, []);

  const formatBudget = (min: number | null, max: number | null) => {
    if (min && max) return `${min}€ – ${max}€`;
    if (max) return `< ${max}€`;
    if (min) return `> ${min}€`;
    return t("card.budgetUndefined");
  };

  const getImage = (s: SearchData) => s.image_urls?.[0] || s.image_url || null;

  if (loading || searches.length === 0) return null;

  return (
    <section style={{ backgroundColor: "#F5F0E8" }} className="pt-8 pb-2 md:pt-10 md:pb-4">
      <div className="container mx-auto px-4" style={{ maxWidth: "1400px" }}>
        <div className="mb-5">
          <h2
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: "24px",
              fontWeight: 700,
              color: "#1B2A4A",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              lineHeight: 1.2,
            }}
          >
            {t("expiring.title")}
          </h2>
          <p style={{ fontSize: "13px", color: "#6B6355", marginTop: "6px" }}>
            {t("expiring.subtitle")}
          </p>
          <div style={{ width: "48px", height: "3px", backgroundColor: "#EF5350", borderRadius: "2px", marginTop: "8px" }} />
        </div>

        <div className="flex gap-4 overflow-x-auto md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 pb-2 -mx-4 px-4 md:mx-0 md:px-0 snap-x snap-mandatory md:snap-none">
          {searches.map((search) => {
            const profile = profiles[search.user_id];
            const image = getImage(search);
            const badge = getDeadlineBadge(search.deadline, t);
            const proposalCount = proposalCounts[search.id] || 0;

            return (
              <div
                key={search.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/recherche/${search.id}`)}
                onKeyDown={activateOnKeyDown(() => navigate(`/recherche/${search.id}`))}
                className="group cursor-pointer bg-white rounded-2xl overflow-hidden border border-[#E8E0D4] transition-all duration-200 flex-shrink-0 w-[85%] sm:w-[45%] md:w-auto snap-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9BB87]"
                style={{ transition: "box-shadow 0.2s ease, transform 0.2s ease" }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 8px 24px rgba(27,42,74,0.12)"; e.currentTarget.style.transform = "translateY(-3px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.transform = "translateY(0)"; }}
              >
                <div className="relative h-[180px] overflow-hidden bg-white p-3">
                  <div className="absolute top-2.5 left-2.5 z-10" onClick={(e) => e.stopPropagation()}>
                    <FavoriteButton searchId={search.id} />
                  </div>
                  {image ? (
                    <ContainedPhoto src={image} alt={search.title} />
                  ) : (
                    <div className="w-full h-full bg-white flex items-center justify-center">
                    </div>
                  )}
                  <Badge
                    style={{
                      position: "absolute", top: "10px", right: "10px",
                      background: "#070E42", color: "#FFFFFF",
                      fontSize: "11px", fontWeight: 500, borderRadius: "20px",
                      padding: "4px 12px", border: "none",
                    }}
                  >
                    <CategoryGlyph slug={search.category} size={15} />
                    <span style={{ marginLeft: 4 }}>{search.category}</span>
                  </Badge>
                  <div
                    className="absolute bottom-3 left-3 flex items-center gap-1.5"
                    style={{
                      background: badge.bg, borderRadius: "20px",
                      padding: "4px 10px", fontSize: "11px", fontWeight: 600, color: badge.color,
                    }}
                  >
                    <Clock className="w-3 h-3" />
                    {badge.label}
                  </div>
                </div>

                <div className="p-4">
                  <TranslatedContent type="search" id={search.id} title={search.title} sourceLang={search.source_lang}>
                    {({ title }) => <h3 className="line-clamp-1" style={{ fontSize: "16px", fontWeight: 600, color: "#1B2A4A", marginBottom: "8px" }}>{title}</h3>}
                  </TranslatedContent>
                  <span style={{ fontSize: "10px", fontWeight: 600, letterSpacing: "0.1em", color: "#8A7A4C", textTransform: "uppercase" }}>
                    {t("card.budget")}
                  </span>
                  <p style={{ fontSize: "20px", fontWeight: 700, color: "#1B2A4A", marginTop: "2px", marginBottom: "12px" }}>
                    {formatBudget(search.budget_min, search.budget_max)}
                  </p>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E8E0D4]">
                    <div className="flex items-center gap-2">
                      {profile?.avatar_url && (
                        <img src={profile.avatar_url} alt={profile.full_name || ""} className="w-6 h-6 rounded-full object-cover" loading="lazy" decoding="async" width={24} height={24} />
                      )}
                      <span style={{ fontSize: "12px", fontWeight: 500, color: "#1B2A4A" }}>
                        {profile?.full_name || t("card.user")}
                      </span>
                    </div>
                    <span className="flex items-center gap-1" style={{ fontSize: "12px", color: "#8A8070" }}>
                      <MapPin className="w-3 h-3" />
                      {profile?.city || t("card.country")}
                    </span>
                  </div>

                  <div className="mt-2" style={{ fontSize: "12px" }}>
                    {proposalCount > 0 ? (
                      <span style={{ color: "#1B2A4A" }}>
                        {t("card.proposalsReceived", { count: proposalCount })}
                      </span>
                    ) : (
                      <span style={{ color: "#C9A84C", fontStyle: "italic" }}>
                        {t("card.firstFindr")}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ExpiringSoon;
