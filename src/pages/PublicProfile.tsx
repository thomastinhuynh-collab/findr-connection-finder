import ContainedPhoto from "@/components/ContainedPhoto";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TranslatedContent from "@/components/TranslatedContent";
import { useTranslation } from "react-i18next";
import ProfileIdentityCard from "@/components/ProfileIdentityCard";
import EditProfileDialog from "@/components/account/EditProfileDialog";
import { findrSalesCountQuery } from "@/components/TodoNowBlock";
import { useAuth } from "@/hooks/useAuth";

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  is_findr: boolean | null;
  is_premium: boolean | null;
  xp_points: number | null;
  level: number | null;
  created_at: string;
}

interface SearchItem {
  id: string;
  title: string;
  description: string | null;
  source_lang: string;
  category: string;
  budget_min: number | null;
  budget_max: number | null;
  status: string | null;
  image_url: string | null;
  created_at: string;
}

interface Evaluation {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  from_profile: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

const PublicProfile = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const isOwner = !!user && user.id === userId;
  const [salesCount, setSalesCount] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [searches, setSearches] = useState<SearchItem[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [averageRating, setAverageRating] = useState<number | null>(null);
  const [gamificationEnabled, setGamificationEnabled] = useState(false);

  useEffect(() => {
    if (userId) {
      fetchProfileData();
    }
    (async () => {
      const { data } = await (supabase as any)
        .from("app_settings")
        .select("gamification_enabled")
        .maybeSingle();
      if (data) setGamificationEnabled(!!data.gamification_enabled);
    })();
  }, [userId]);

  useEffect(() => {
    // Le nombre de ventes n'est lisible que par la personne elle-même.
    if (!isOwner || !userId) { setSalesCount(null); return; }
    findrSalesCountQuery(userId).then(({ count, error }) => { if (!error) setSalesCount(count || 0); });
  }, [isOwner, userId]);

  const fetchProfileData = async () => {
    // Fetch profile
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select(
        "id, user_id, full_name, avatar_url, bio, is_findr, xp_points, level, created_at, updated_at, is_premium, city, banner_url",
      )
      .eq("user_id", userId)
      .single();

    if (profileError) {
      console.error("Error fetching profile:", profileError);
      setLoading(false);
      return;
    }

    setProfile(profileData);

    // Fetch user's searches
    const { data: searchesData } = await supabase
      .from("searches")
      .select("id, title, description, source_lang, category, budget_min, budget_max, status, image_url, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (searchesData) {
      setSearches(searchesData);
    }

    // Fetch evaluations received by this user
    const { data: evaluationsData } = await supabase
      .from("evaluations")
      .select("*")
      .eq("to_user_id", userId)
      .order("created_at", { ascending: false });

    if (evaluationsData && evaluationsData.length > 0) {
      // Fetch profiles of evaluators
      const fromUserIds = [...new Set(evaluationsData.map(e => e.from_user_id))];
      const { data: fromProfiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", fromUserIds);

      const profilesMap = new Map(fromProfiles?.map(p => [p.user_id, p]) || []);

      const evalsWithProfiles = evaluationsData.map(evaluation => ({
        ...evaluation,
        from_profile: profilesMap.get(evaluation.from_user_id) || null
      }));

      setEvaluations(evalsWithProfiles);

      // Calculate average rating
      const avg = evaluationsData.reduce((sum, e) => sum + e.rating, 0) / evaluationsData.length;
      setAverageRating(avg);
    }

    setLoading(false);
  };

  const formatBudget = (min: number | null, max: number | null) => {
    if (min && max) return `${min}-${max}€`;
    if (max) return `< ${max}€`;
    if (min) return `> ${min}€`;
    return t("common.notDefined");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F1E8]">
        <Navbar />
        <div className="flex items-center justify-center py-32">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-32 text-center">
          <h1 className="text-2xl font-bold text-primary mb-4">{t("publicProfile.notFound")}</h1>
          <Button onClick={() => {
            const idx = (window.history.state as any)?.idx;
            if (typeof idx === "number" && idx > 0) navigate(-1);
            else navigate("/");
          }}>{t("common.back")}</Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F1E8]">
      <Navbar />
      
      <main className="container mx-auto px-4 pb-8 pt-24">
        {/* Back button */}
        <Button
          variant="ghost"
          onClick={() => {
            const idx = (window.history.state as any)?.idx;
            if (typeof idx === "number" && idx > 0) navigate(-1);
            else navigate("/");
          }}
          className="mb-6 -ml-2"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
           {t("common.back")}
        </Button>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-7">
          {/* Left column - Profile info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="sticky top-24">
              <ProfileIdentityCard
                profile={profile}
                userId={profile.user_id}
                rating={{ average: averageRating, count: evaluations.length }}
                searchesCount={searches.length}
                salesCount={isOwner ? salesCount : null}
                isOwner={isOwner}
                verified={isOwner && !!user?.email_confirmed_at}
                onEdit={isOwner ? () => setEditOpen(true) : undefined}
                gamificationEnabled={gamificationEnabled}
              />
            </div>
          </motion.div>

          {/* Right column - Searches only */}
          <div className="min-w-0">
            {/* Searches */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <h2 className="text-xl font-bold text-primary mb-4 flex items-center gap-2">
                <MessageCircle className="w-5 h-5" />
                 {t("publicProfile.searchesBy", { name: profile.full_name?.split(" ")[0] || t("publicProfile.thisUser") })}
              </h2>
              
              {searches.length === 0 ? (
                <div className="bg-card rounded-xl border border-border p-8 text-center">
                   <p className="text-muted-foreground">{t("publicProfile.noSearches")}</p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {searches.map((search) => (
                    <div
                      key={search.id}
                      onClick={() => navigate(`/recherche/${search.id}`)}
                      className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-lg transition-all cursor-pointer group"
                    >
                      <div className="h-32 overflow-hidden bg-white p-2">
                        {search.image_url ? (
                          <ContainedPhoto src={search.image_url} alt={search.title} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant={search.status === "active" ? "default" : "secondary"}>
                             {search.status === "active" ? t("publicProfile.active") : t("publicProfile.completed")}
                          </Badge>
                          <Badge variant="outline">{search.category}</Badge>
                        </div>
                         <TranslatedContent type="search" id={search.id} title={search.title} description={search.description} sourceLang={search.source_lang}>
                           {({ title }) => <h3 className="font-medium text-primary group-hover:text-accent transition-colors line-clamp-2">{title}</h3>}
                         </TranslatedContent>
                        <p className="text-sm text-muted-foreground mt-1">
                          {formatBudget(search.budget_min, search.budget_max)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </main>

      <Footer />

      {isOwner && <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} profile={profile as any} onSaved={fetchProfileData} />}
    </div>
  );
};

export default PublicProfile;
