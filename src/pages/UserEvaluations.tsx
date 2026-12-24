import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadError } from "@/components/MySpaceStates";
import ReviewCard from "@/components/reviews/ReviewCard";
import ReviewSummaryCard from "@/components/reviews/ReviewSummaryCard";
import NotFound from "@/pages/NotFound";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRatingSummary, type RatingSummary } from "@/hooks/useRatingSummary";
import { useReviews } from "@/hooks/useReviews";
import { averageShipDays, elidedKey, firstName, starDistribution, type ReviewRole } from "@/lib/reviewDisplay";

const INK = "#0A1628";
const MUTED = "#6E6451";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RoleFilter = ReviewRole | "all";
type Tab = "received" | "given";

const Loading = () => {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className="space-y-3">
      <span className="sr-only">{t("common.loading")}</span>
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  );
};

interface ListProps {
  userId: string;
  viewerId: string;
  direction: Tab;
  role: RoleFilter;
  profileName: string;
}

const ReviewList = ({ userId, viewerId, direction, role, profileName }: ListProps) => {
  const { t } = useTranslation();
  const query = useReviews({ userId, direction, role, enabled: true });
  const reviews = query.data?.pages.flatMap((p) => p.reviews) ?? [];

  if (query.isLoading) return <Loading />;
  if (query.isError && reviews.length === 0) return <LoadError onRetry={() => query.refetch()} />;
  if (reviews.length === 0) {
    // Sans aucun avis reçu, la synthèse le dit déjà.
    if (direction === "received" && role === "all") return null;
    return (
      <p className="py-8 text-center text-[13px]" style={{ color: MUTED }}>
        {t(direction === "given" ? "reviewsPage.emptyGiven" : "reviewsPage.emptyFilter")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          viewerId={viewerId}
          direction={direction}
          recipientName={direction === "given" ? firstName(review.person?.full_name) || t("reviewsPage.anonymous") : profileName}
        />
      ))}
      {query.hasNextPage && (
        <div className="pt-2 text-center">
          <Button variant="outline" className="min-h-11 rounded-full" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {t("reviewsPage.loadMore")}
          </Button>
        </div>
      )}
    </div>
  );
};

const RoleFilters = ({ summary, value, onChange }: { summary: RatingSummary; value: RoleFilter; onChange: (r: RoleFilter) => void }) => {
  const { t } = useTranslation();
  const filters: { key: RoleFilter; count: number }[] = [
    { key: "all", count: summary.count },
    { key: "findr", count: summary.asFindr },
    { key: "buyr", count: summary.asBuyr },
  ];
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {filters.map((filter) => {
        const active = value === filter.key;
        const label = t(`reviewsPage.filters.${filter.key}`, { count: filter.count });
        return (
          <button
            key={filter.key}
            type="button"
            aria-pressed={active}
            aria-label={label}
            onClick={() => onChange(filter.key)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "border-[#0A1628] bg-[#0A1628] text-white" : "border-[#E8E0D4] bg-transparent text-[#0A1628]"}`}
            style={{ fontWeight: active ? 600 : 400 }}
          >
            <span className="sm:hidden">{t(`reviewsPage.filtersShort.${filter.key}`)}</span>
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
};

const ReviewsContent = ({ userId, viewerId, profileName }: { userId: string; viewerId: string; profileName: string }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("received");
  const [role, setRole] = useState<RoleFilter>("all");
  const isOwner = viewerId === userId;

  const summaryQuery = useRatingSummary(userId);
  const all = useReviews({ userId, direction: "received", role: "all", enabled: true });
  const profile = useQuery({
    queryKey: ["review-profile-findr", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("is_findr").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (summaryQuery.isLoading || all.isLoading) return <Loading />;
  const summary = summaryQuery.data;
  if (!summary || (all.isError && !all.data)) {
    return <LoadError onRetry={() => { summaryQuery.refetch(); all.refetch(); }} />;
  }

  const loaded = all.data?.pages.flatMap((p) => p.reviews) ?? [];
  const received = (
    <div className="space-y-4">
      {summary.count > 0 && <RoleFilters summary={summary} value={role} onChange={setRole} />}
      <ReviewList userId={userId} viewerId={viewerId} direction="received" role={role} profileName={profileName} />
    </div>
  );

  return (
    <div className="space-y-4">
      <ReviewSummaryCard
        summary={summary}
        distribution={starDistribution(loaded)}
        shipDays={profile.data?.is_findr ? averageShipDays(loaded) : null}
      />
      {isOwner ? (
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList>
            <TabsTrigger value="received" className="min-h-9">{t("reviewsPage.tabs.received")}</TabsTrigger>
            <TabsTrigger value="given" className="min-h-9">{t("reviewsPage.tabs.given")}</TabsTrigger>
          </TabsList>
          <TabsContent value="received" className="mt-3">{received}</TabsContent>
          <TabsContent value="given" className="mt-3">
            <ReviewList userId={userId} viewerId={viewerId} direction="given" role="all" profileName={profileName} />
          </TabsContent>
        </Tabs>
      ) : received}
    </div>
  );
};

const ReviewsPage = ({ userId }: { userId: string }) => {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const { data: fullName } = useQuery({
    queryKey: ["review-profile-name", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("full_name").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data?.full_name ?? null;
    },
  });
  const name = firstName(fullName) || t("reviewsPage.thisUser");
  const elided = (key: string) => t(elidedKey(key, firstName(fullName)), { name });

  return (
    <div className="min-h-screen bg-[#F5F1E8]">
      <Navbar />
      <main className="container mx-auto px-4 pb-10 pt-24">
        <div className="mx-auto max-w-[860px]">
          <Link to={`/profil/${userId}`} className="relative inline-block rounded-sm text-[13px] after:absolute after:-inset-x-2 after:-inset-y-3 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" style={{ color: "#3B507D" }}>
            {elided("reviewsPage.back")}
          </Link>
          <h1 className="mb-5 mt-3 break-words font-display text-[30px] leading-[38px]" style={{ fontWeight: 500, color: "#1A1A1A" }}>
            {elided("reviewsPage.title")}
          </h1>

          {loading ? (
            <Loading />
          ) : user ? (
            <ReviewsContent userId={userId} viewerId={user.id} profileName={name} />
          ) : (
            // La base réserve les avis aux personnes connectées.
            <div className="rounded-xl border border-[#E8E0D4] bg-white px-4 py-8 text-center">
              <p className="text-[14px]" style={{ color: INK }}>{t("reviewsPage.signInTitle")}</p>
              <Button className="mt-4 min-h-11 rounded-full" onClick={() => setAuthOpen(true)}>{t("reviewsPage.signIn")}</Button>
              <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

const UserEvaluations = () => {
  const { userId } = useParams();
  if (!userId || !UUID.test(userId)) return <NotFound />;
  // La clé remet les onglets et filtres à zéro quand on passe d'une personne à l'autre.
  return <ReviewsPage key={userId} userId={userId} />;
};

export default UserEvaluations;
