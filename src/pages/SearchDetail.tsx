import { SHOW_SEARCH_DEADLINE } from "@/lib/featureFlags";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useState, useEffect, useMemo } from "react";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Clock, 
  Euro, 
  Calendar,
  MessageCircle, 
  Tag,
  Star,
  Shield,
  Crown,
  Loader2,
  CalendarClock,
  Lock,
  HelpCircle
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import ProposalList from "@/components/ProposalList";
import { UserRatingInline } from "@/components/RatingInline";
import ReservationCard from "@/components/ReservationCard";
import ReservationBadge from "@/components/ReservationBadge";
import FavoriteButton from "@/components/FavoriteButton";
import ShareSearchButton from "@/components/ShareSearchButton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useStripeConnect } from "@/hooks/useStripeConnect";
import { useTranslation } from "react-i18next";
import { useTranslatedContent } from "@/hooks/useTranslatedContent";
import TranslationNotice from "@/components/TranslationNotice";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { getSubcategoryLabelKey } from "@/lib/categories";
import { getSearchConditionLabelKey } from "@/lib/searchCondition";
import { hasShipFrom } from "@/lib/shipFrom";
import { isLabelFlowSale } from "@/lib/deliveryChoice";
import ContainedPhoto from "@/components/ContainedPhoto";
import PhotoLightbox from "@/components/PhotoLightbox";
import { Check } from "lucide-react";
import PurchasePanel from "@/components/PurchasePanel";
import ReviewDialog from "@/components/ReviewDialog";
import { useSaleReview } from "@/hooks/useSaleReview";
import { canReview, reviewDeadline, saleFacts } from "@/lib/reviews";
import PurchaseReturnBanner, { usePaymentReturn } from "@/components/PurchaseReturnBanner";
import { buyrLabelAction } from "@/lib/buyrLabelAction";
import { findRetainedProposal, purchaseProgress, type PurchasePayment } from "@/lib/purchaseProgress";

/** Mise en page ordinateur (lg) affichée : un seul exemplaire de la liste répond aux demandes d'ouverture. */
const useIsDesktopLayout = () => {
  const [desktop, setDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
};

const PURCHASE_POLL_MS = 2000;
const PURCHASE_POLL_MAX = 15;

const PurchasedRibbon = ({ label }: { label: string }) => (
  <span
    data-testid="purchased-ribbon"
    className="absolute flex items-center font-sans"
    style={{
      left: 0, top: 18, gap: 8, background: '#0A1628', color: '#D9BB87', padding: '7px 16px 7px 14px',
      fontSize: 11, fontWeight: 600, letterSpacing: '.16em', textTransform: 'uppercase',
      borderRadius: '0 6px 6px 0', boxShadow: '0 2px 6px rgba(0,0,0,.18)',
    }}
  >
    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
    {label}
  </span>
);

const CategoryLabel = ({ category, subcategory }: { category: string; subcategory?: string | null }) => {
  const { t } = useTranslation();
  const { subcategoriesBrowseEnabled } = useFeatureFlags();
  if (!subcategoriesBrowseEnabled || !subcategory) return <>{category}</>;
  const key = getSubcategoryLabelKey(category, subcategory);
  return <>{category} › {key ? t(key) : subcategory}</>;
};

interface SearchWithProfile {
  id: string;
  title: string;
  description: string | null;
  condition?: string | null;
  category: string;
  subcategory?: string | null;
  budget_min: number | null;
  budget_max: number | null;
  urgency: string | null;
  deadline: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  status: string | null;
  created_at: string;
  user_id: string;
  source_lang?: string | null;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    is_premium: boolean | null;
    xp_points: number | null;
    level: number | null;
  } | null;
}

const getDeadlineBadge = (deadline: string | null) => {
  if (!deadline) return null;
  const diffMs = new Date(deadline).getTime() - Date.now();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const dateLabel = new Date(deadline).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
  if (diffMs <= 0) {
    return { label: `Délai dépassé (éch. ${dateLabel})`, bg: "#E8E4DC", color: "#6B6355", border: "#D4CCBC" };
  }
  const unit = days <= 1 ? "jour" : "jours";
  const value = days < 1 ? 1 : days;
  const label = `Il reste ${value} ${unit} (éch. ${dateLabel})`;
  if (days < 3) return { label, bg: "rgba(239,83,80,0.12)", color: "#B03A2E", border: "#EF5350" };
  if (days <= 7) return { label, bg: "rgba(240,173,78,0.14)", color: "#8A5A12", border: "#E0A73C" };
  return { label, bg: "#F5F0E8", color: "#1B2A4A", border: "#C9A84C" };
};


interface Proposal {
  id: string;
  title: string;
  description: string | null;
  proposed_price: number;
  image_urls: string[];
  product_link: string | null;
  status: string;
  created_at: string;
  findr_id: string;
  findr_profile?: {
    full_name: string | null;
    avatar_url: string | null;
    is_premium: boolean | null;
  };
}

interface UserProfile {
  is_premium: boolean | null;
  xp_points: number | null;
  stripe_onboarding_complete?: boolean | null;
}

interface Reservation {
  id: string;
  search_id: string;
  findr_id: string;
  buyr_id: string;
  justification: string;
  requested_duration_days: number;
  approved_duration_days: number | null;
  status: string;
  expires_at: string | null;
  created_at: string;
  findr_profile?: {
    full_name: string | null;
    avatar_url: string | null;
  };
}

const urgencyLabels: Record<string, string> = {
  "3-days": "3 jours",
  "1-week": "1 semaine",
  "2-weeks": "2 semaines",
  "1-month": "1 mois",
  "no-rush": "Pas pressé",
  "normal": "Normal",
};

const SearchDetailCarousel = ({ search, activeReservation, isReserved, purchased = false }: {
  search: SearchWithProfile;
  activeReservation: Reservation | undefined;
  isReserved: boolean;
  purchased?: boolean;
}) => {
  const { t } = useTranslation();
  const allImages = useMemo(() => {
    const imgs: string[] = [];
    if (search.image_urls?.length) imgs.push(...search.image_urls);
    else if (search.image_url) imgs.push(search.image_url);
    return imgs;
  }, [search.image_url, search.image_urls]);

  const [current, setCurrent] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  if (allImages.length === 0) {
    return (
      <div className="relative rounded-xl overflow-hidden mb-6 bg-secondary">
        <div className="w-full h-[260px] md:h-[420px] flex items-center justify-center">
        </div>
        {purchased && <PurchasedRibbon label={t("purchase.ribbon")} />}
        <div className="absolute top-3 right-3 flex gap-2">
          {isReserved && <ReservationBadge expiresAt={activeReservation?.expires_at || null} />}
          <span style={{ backgroundColor: 'rgba(27,42,74,0.92)', color: '#C9A84C', fontSize: '12px', fontWeight: 500, letterSpacing: '0.05em', borderRadius: '20px', padding: '6px 14px' }}><CategoryLabel category={search.category} subcategory={search.subcategory} /></span>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6">
      {/* Main image */}
      <div className="relative rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          className="block w-full h-[260px] md:h-[420px] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
          aria-label={t("photos.open")}
        >
          <ContainedPhoto key={current} src={allImages[current]} alt={search.title} />
        </button>

        {/* Counter */}
        {allImages.length > 1 && (
          <span className="absolute bottom-3 right-3 text-white text-xs px-2.5 py-1 rounded-full" style={{ background: "rgba(0,0,0,0.5)", fontSize: "12px" }}>
            {current + 1} / {allImages.length}
          </span>
        )}

        {/* Arrows */}
        {allImages.length > 1 && (
          <>
            <button
              onClick={() => setCurrent(current - 1)}
              disabled={current === 0}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center border-none transition-colors" aria-label="Image précédente"
              style={{
                background: current === 0 ? "rgba(27,42,74,0.3)" : "rgba(27,42,74,0.7)",
                cursor: current === 0 ? "default" : "pointer",
                opacity: current === 0 ? 0.3 : 1,
              }}
              onMouseEnter={(e) => { if (current !== 0) e.currentTarget.style.background = "rgba(27,42,74,0.95)"; }}
              onMouseLeave={(e) => { if (current !== 0) e.currentTarget.style.background = "rgba(27,42,74,0.7)"; }}
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={() => setCurrent(current + 1)}
              disabled={current === allImages.length - 1}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center border-none transition-colors" aria-label="Image suivante"
              style={{
                background: current === allImages.length - 1 ? "rgba(27,42,74,0.3)" : "rgba(27,42,74,0.7)",
                cursor: current === allImages.length - 1 ? "default" : "pointer",
                opacity: current === allImages.length - 1 ? 0.3 : 1,
              }}
              onMouseEnter={(e) => { if (current !== allImages.length - 1) e.currentTarget.style.background = "rgba(27,42,74,0.95)"; }}
              onMouseLeave={(e) => { if (current !== allImages.length - 1) e.currentTarget.style.background = "rgba(27,42,74,0.7)"; }}
            >
              <ChevronRight className="w-5 h-5 text-white" />
            </button>
          </>
        )}

        {/* Badges overlay */}
        {purchased && <PurchasedRibbon label={t("purchase.ribbon")} />}
        {!purchased && SHOW_SEARCH_DEADLINE && search.urgency === "3-days" && (
          <Badge className="absolute top-4 left-4 bg-destructive text-destructive-foreground text-sm px-3 py-1">{t("searchDetail.urgent")}</Badge>
        )}
        <div className="absolute top-3 right-3 flex gap-2">
          {isReserved && <ReservationBadge expiresAt={activeReservation?.expires_at || null} />}
          <span style={{ backgroundColor: 'rgba(27,42,74,0.92)', color: '#C9A84C', fontSize: '12px', fontWeight: 500, letterSpacing: '0.05em', borderRadius: '20px', padding: '6px 14px' }}><CategoryLabel category={search.category} subcategory={search.subcategory} /></span>
        </div>
      </div>

      <PhotoLightbox
        images={allImages}
        index={current}
        open={viewerOpen}
        alt={search.title}
        onOpenChange={setViewerOpen}
        onIndexChange={setCurrent}
      />

      {/* Dots */}
      {allImages.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {allImages.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className="border-none p-0 transition-all" aria-label={`Aller à l'image ${i + 1}`}
              style={{
                width: i === current ? "24px" : "8px",
                height: "8px",
                borderRadius: i === current ? "4px" : "50%",
                background: i === current ? "#C9A84C" : "#D4CCBC",
                cursor: "pointer",
              }}
            />
          ))}
        </div>
      )}

      {/* Thumbnails */}
      {allImages.length > 1 && (
        <div className="flex gap-2 mt-3">
          {allImages.map((img, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className="p-0 border-2 rounded-md overflow-hidden transition-all"
              style={{
                width: "64px",
                height: "64px",
                borderColor: i === current ? "#C9A84C" : "transparent",
                opacity: i === current ? 1 : 0.6,
                cursor: "pointer",
              }}
              onMouseEnter={(e) => { if (i !== current) e.currentTarget.style.opacity = "1"; }}
              onMouseLeave={(e) => { if (i !== current) e.currentTarget.style.opacity = "0.6"; }}
            >
              <img src={img} alt={`${search.title} ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const SearchDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { startOnboarding, loading: stripeLoading } = useStripeConnect();
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState<SearchWithProfile | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [salePayments, setSalePayments] = useState<Record<string, PurchasePayment>>({});
  const [shipRequest, setShipRequest] = useState(0);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [responseHours, setResponseHours] = useState<number | null>(null);
  const [gamificationEnabled, setGamificationEnabled] = useState(false);
  const [stripeGateOpen, setStripeGateOpen] = useState(false);
  const stripeReady = !!userProfile?.stripe_onboarding_complete;
  const [shipFromGateOpen, setShipFromGateOpen] = useState(false);

  // ----- Vue buyr : recherche achetée -----
  const [, setSearchParams] = useSearchParams();
  const paymentReturn = usePaymentReturn();
  const isDesktop = useIsDesktopLayout();
  const [confirmReceiptRequest, setConfirmReceiptRequest] = useState(0);
  const [paymentsRefresh, setPaymentsRefresh] = useState(0);
  const [pollCount, setPollCount] = useState(0);
  const [proposalsToggled, setProposalsToggled] = useState<boolean | null>(null);
  const isOwner = !!search && user?.id === search.user_id;
  const acceptedProposal = findRetainedProposal(proposals);
  const purchasePayment = acceptedProposal ? salePayments[acceptedProposal.id] : undefined;
  const progress = purchaseProgress(acceptedProposal, purchasePayment);
  // Avis du buyr sur le findr, proposé dans « Ton achat » tant que la fenêtre est ouverte.
  const saleReview = useSaleReview(isOwner ? purchasePayment?.id : undefined, user?.id, purchasePayment?.payment_status);
  const [reviewOpen, setReviewOpen] = useState(false);
  const purchased = isOwner && progress.purchased;

  // Retour de Stripe : le webhook arrive parfois après le retour, on relit jusqu'à la confirmation.
  useEffect(() => {
    if (!isOwner || paymentReturn.outcome !== "succes" || purchased || pollCount >= PURCHASE_POLL_MAX) return;
    const timer = setTimeout(() => {
      fetchProposals();
      setPaymentsRefresh((n) => n + 1);
      setPollCount((n) => n + 1);
    }, PURCHASE_POLL_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, paymentReturn.outcome, purchased, pollCount]);

  // Une fois achetée, les autres propositions sont repliées par défaut.
  useEffect(() => {
    if (purchased) setProposalsToggled(null);
  }, [purchased]);
  const translatedSearch = useTranslatedContent({
    type: "search",
    id: search?.id,
    title: search?.title ?? "",
    description: search?.description,
    sourceLang: search?.source_lang,
  });

  usePageMeta({
    title: search ? `${translatedSearch.title} — findr` : undefined,
    description: search
      ? (translatedSearch.description?.trim()
          ? `${translatedSearch.description.trim().slice(0, 155)}${translatedSearch.description.trim().length > 155 ? "…" : ""}`
          : `Recherche ${search.category} publiée sur findr. Propose cet objet et gagne de l'argent en chinant.`)
      : undefined,
  });


  useEffect(() => {
    if (id) {
      fetchSearch();
      fetchProposals();
      fetchReservations();
    }
  }, [id]);

  useEffect(() => {
    if (user) {
      fetchUserProfile();
    }
  }, [user]);

  const fetchSearch = async () => {
    const { data, error } = await supabase
      .from("searches")
      .select("id, user_id, title, description, category, subcategory, condition, brand, budget_min, budget_max, urgency, image_url, image_urls, status, created_at, deadline, source_lang")
      .eq("id", id)
      .single();

    if (error) {
      console.error("Error fetching search:", error);
      setLoading(false);
      return;
    }

    // Fetch profile separately
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, avatar_url, is_premium, xp_points, level")
      .eq("user_id", data.user_id)
      .single();

    setSearch({
      ...data,
      profiles: profile
    } as any);
    setLoading(false);
    fetchOwnerMeta(data.user_id);
  };

  const fetchOwnerMeta = async (ownerId: string) => {
    const [{ data: settings }, { data: msgs }] = await Promise.all([
      supabase.from("app_settings").select("gamification_enabled").maybeSingle(),
      supabase
        .from("messages")
        .select("search_id, sender_id, receiver_id, created_at")
        .or(`sender_id.eq.${ownerId},receiver_id.eq.${ownerId}`)
        .order("created_at", { ascending: true }),
    ]);

    setGamificationEnabled(!!settings?.gamification_enabled);

    // Average first-response delay: per conversation thread, first inbound -> first reply
    if (msgs && msgs.length > 0) {
      const threads: Record<string, { inbound?: number; reply?: number }> = {};
      msgs.forEach((m: any) => {
        const other = m.sender_id === ownerId ? m.receiver_id : m.sender_id;
        const key = `${m.search_id}:${other}`;
        const t = new Date(m.created_at).getTime();
        const th = threads[key] || (threads[key] = {});
        if (m.receiver_id === ownerId) {
          if (th.inbound === undefined) th.inbound = t;
        } else if (th.inbound !== undefined && th.reply === undefined) {
          th.reply = t;
        }
      });
      const deltas = Object.values(threads)
        .filter((t) => t.inbound !== undefined && t.reply !== undefined)
        .map((t) => (t.reply! - t.inbound!) / (1000 * 60 * 60));
      if (deltas.length > 0) {
        const avgH = deltas.reduce((a, b) => a + b, 0) / deltas.length;
        setResponseHours(Math.max(1, Math.ceil(avgH)));
      }
    }
  };


  const fetchProposals = async () => {
    const { data, error } = await supabase
      .from("proposals")
      .select("id, search_id, findr_id, title, description, proposed_price, image_urls, product_link, status, created_at, updated_at, source_lang, object_size, parcel_weight_kg")
      .eq("search_id", id)
      .neq("status", "withdrawn")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching proposals:", error);
      return;
    }

    // Fetch findr profiles for each proposal
    const proposalsWithProfiles = await Promise.all(
      (data || []).map(async (proposal) => {
        const { data: findrProfile } = await supabase
          .from("profiles")
          .select("full_name, avatar_url, is_premium")
          .eq("user_id", proposal.findr_id)
          .maybeSingle();

        return {
          ...proposal,
          findr_profile: findrProfile
        };
      })
    );

    setProposals(proposalsWithProfiles as Proposal[]);
  };

  const fetchReservations = async () => {
    if (!id) return;

    const { data, error } = await supabase
      .from("reservations")
      .select("id, search_id, findr_id, buyr_id, justification, requested_duration_days, approved_duration_days, status, expires_at, created_at, renewal_count")
      .eq("search_id", id)
      .in("status", ["pending", "approved"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching reservations:", error);
      return;
    }

    // Fetch findr profiles
    const reservationsWithProfiles = await Promise.all(
      (data || []).map(async (reservation) => {
        const { data: findrProfile } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("user_id", reservation.findr_id)
          .maybeSingle();

        return {
          ...reservation,
          findr_profile: findrProfile
        };
      })
    );

    setReservations(reservationsWithProfiles as Reservation[]);
  };

  const fetchUserProfile = async () => {
    if (!user) return;

    const { data } = await supabase.rpc("get_my_profile");

    setUserProfile(data as any);
  };

  const formatBudget = (min: number | null, max: number | null) => {
    if (min && max) return `${min} - ${max}€`;
    if (max) return `Jusqu'à ${max}€`;
    if (min) return `À partir de ${min}€`;
    return t("card.budgetUndefined");
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    return new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(diffHours < 24 ? -Math.max(diffHours, 1) : -diffDays, diffHours < 24 ? "hour" : "day");
  };

  const handleContact = () => {
    if (!user) {
      toast({
        title: t("searchDetail.loginRequired"),
        description: t("searchDetail.loginToContact"),
        variant: "destructive",
      });
      return;
    }
    navigate(`/messagerie/${id}`);
  };

  const handleProposal = () => {
    if (!user) {
      toast({
        title: t("searchDetail.loginRequired"),
        description: t("searchDetail.loginToPropose"),
        variant: "destructive",
      });
      return;
    }
    if (!stripeReady) {
      setStripeGateOpen(true);
      return;
    }
    if (!hasShipFrom(userProfile as any)) {
      setShipFromGateOpen(true);
      return;
    }
    navigate(`/proposition/${id}`);
  };


  const handleReservation = () => {
    if (!user) {
      toast({
        title: t("searchDetail.loginRequired"),
        description: t("searchDetail.loginToReserve"),
        variant: "destructive",
      });
      return;
    }
    navigate(`/reservation/${id}`);
  };

  // Check if user can interact (for reserved searches)
  const activeReservation = reservations.find(r => r.status === "approved");
  const isReserved = search?.status === "reserved" && activeReservation;
  const canInteract = !isReserved || activeReservation?.findr_id === user?.id;
  const hasExistingReservation = reservations.some(
    r => r.findr_id === user?.id && (r.status === "pending" || r.status === "approved")
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <main className="pt-24 pb-16 flex items-center justify-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </main>
        {/* Blocage : adresse d'expédition manquante */}
      <Dialog open={shipFromGateOpen} onOpenChange={setShipFromGateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle style={{ color: '#070E42' }}>{t("shipFrom.gateTitle")}</DialogTitle>
            <DialogDescription>{t("shipFrom.gateText")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setShipFromGateOpen(false)}>{t("searchDetail.later")}</Button>
            <Button
              onClick={() => navigate("/parametres#adresse")}
              style={{ backgroundColor: '#070E42', color: '#F5F0EA' }}
            >
              {t("shipFrom.gateCta")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
      </div>
    );
  }
  
  if (!search) {
    return (
      <div className="min-h-screen bg-background">
        <main className="pt-24 pb-16">
          <div className="container mx-auto px-4 text-center">
            <h1 className="text-2xl font-serif font-bold text-primary mb-4">
               {t("searchDetail.notFound")}
            </h1>
            <Button onClick={() => navigate("/recherches")}>
               {t("searchDetail.back")}
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const pendingProposals = proposals.filter(p => p.status === "pending").length;
  const deadlineBadge = getDeadlineBadge(search.deadline);
  const conditionLabelKey = getSearchConditionLabelKey(search);

  const titleBlock = (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div>
        {purchased && (
          <span
            data-testid="purchased-pill"
            className="inline-flex items-center font-sans"
            style={{
              gap: 6, marginBottom: 10, background: '#F5F1E8', border: '1px solid #D9BB87', borderRadius: 999,
              padding: '4px 11px', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#0A1628',
            }}
          >
            <Check size={11} strokeWidth={2.6} aria-hidden="true" />
            {t("purchase.ribbon")}
          </span>
        )}
        <h1
          className="font-display text-[24px] leading-[32px] md:text-[32px] md:leading-[40px]"
          style={{ fontWeight: 500, color: '#1A1A1A' }}
        >
          {translatedSearch.title}
        </h1>
      </div>
      {!isOwner && (
        <FavoriteButton searchId={search.id} className="flex-shrink-0 border border-[#E8E0D4]" />
      )}
    </div>
  );

  const badgesBlock = (
    <div className="flex flex-wrap gap-2 mb-6">
      <span
        className="flex items-center gap-2 rounded-[20px] px-[14px] py-[6px]"
        style={{ backgroundColor: '#1B2A4A', color: '#FFFFFF', fontSize: '13px', fontWeight: 500 }}
      >
        <Euro className="w-4 h-4" style={{ color: '#C9A84C' }} />
        {formatBudget(search.budget_min, search.budget_max)}
      </span>
      {conditionLabelKey && (
        <span
          data-testid="search-condition"
          className="flex items-center gap-1 rounded-[20px] px-[14px] py-[6px]"
          style={{ backgroundColor: '#FFFFFF', color: '#1B2A4A', fontSize: '13px', fontWeight: 500, border: '1.5px solid #E8E2D9' }}
        >
          <span style={{ color: '#777777' }}>{t("postSearch.condition")} :</span>
          {t(conditionLabelKey)}
        </span>
      )}
      {SHOW_SEARCH_DEADLINE && deadlineBadge && (
        <span
          className="flex items-center gap-2 rounded-[20px] px-[14px] py-[6px]"
          style={{ backgroundColor: deadlineBadge.bg, color: deadlineBadge.color, fontSize: '13px', fontWeight: 600, border: `1.5px solid ${deadlineBadge.border}` }}
        >
          <Clock className="w-4 h-4" />
          {deadlineBadge.label}
        </span>
      )}
      <span
        className="flex items-center gap-2 rounded-[20px] px-[14px] py-[6px]"
        style={{ backgroundColor: '#F0F0F0', color: '#555555', fontSize: '13px', fontWeight: 500, border: '1.5px solid #E0E0E0' }}
      >
        <Calendar className="w-4 h-4" style={{ color: '#777777' }} />
         {t("searchDetail.published", { date: formatDate(search.created_at) })}
      </span>
    </div>
  );

  const descriptionBlock = (
    <div className="bg-card border border-border rounded-2xl p-6 mb-6">
       <h2 className="text-lg font-semibold text-primary mb-4">{t("searchDetail.description")}</h2>
      <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
         {translatedSearch.description?.trim() || t("searchDetail.noDescription")}
      </p>
       <div className="mt-3"><TranslationNotice translated={translatedSearch.isTranslated} showingOriginal={translatedSearch.showOriginal} loading={translatedSearch.loading} error={translatedSearch.error} onToggle={translatedSearch.canToggle ? translatedSearch.toggle : undefined} /></div>
    </div>
  );

  const proposalsPanel = (
    <Collapsible defaultOpen={proposals.length > 0} className="bg-card border border-border rounded-2xl overflow-hidden">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-secondary/30 transition-colors text-left">
        <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-accent" />
           {t("searchDetail.proposals")}
        </h2>
        <div className="flex items-center gap-2">
          {proposals.length === 0 ? (
            <span style={{ fontSize: '13px', color: '#C9A84C', fontStyle: 'italic' }}>
              {t("searchDetail.noProposals")}
            </span>
          ) : (
            <>
              <span className="text-sm text-accent font-medium">
                {proposals.length} proposition{proposals.length !== 1 ? "s" : ""}
              </span>
              {isOwner && pendingProposals > 0 && (
                <Badge className="bg-accent text-accent-foreground">
                  {pendingProposals} nouvelle{pendingProposals !== 1 ? "s" : ""}
                </Badge>
              )}
              <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 [[data-state=open]>&]:rotate-180" />
            </>
          )}
        </div>
      </CollapsibleTrigger>
      {proposals.length > 0 && (
        <CollapsibleContent>
          <div className="px-6 pb-6">
            <ProposalList
              proposals={proposals}
              isOwner={isOwner}
              searchId={id || ""}
              searchOwnerId={search.user_id}
              isPremium={userProfile?.is_premium || false}
              onProposalUpdate={() => {
                fetchProposals();
              }}
              buyrFirstName={(search.profiles?.full_name || "").trim().split(/\s+/)[0] || ""}
              shipRequest={shipRequest}
              onPaymentsChange={(m) => setSalePayments(m as typeof salePayments)}
            />
          </div>
        </CollapsibleContent>
      )}
    </Collapsible>
  );

  // Vue buyr : un seul bloc pour la liste, jamais démonté (forceMount + clé stable), replié ou déplacé
  // selon l'état d'achat. `active` désigne l'exemplaire de la mise en page affichée.
  const proposalsOpen = proposalsToggled ?? (purchased ? false : proposals.length > 0);
  const ownerProposalsCard = (active: boolean) => (
    <Collapsible
      key="owner-proposals"
      open={proposalsOpen}
      onOpenChange={setProposalsToggled}
      data-testid="owner-proposals"
      className={purchased ? "mb-6" : "bg-card border border-border rounded-2xl overflow-hidden"}
      style={purchased
        ? { background: '#FFFFFF', border: '1px solid #E8E0D4', borderRadius: 12, padding: '14px 18px', opacity: 0.85, marginTop: 22 }
        : undefined}
    >
      {purchased ? (
        <CollapsibleTrigger className="flex items-center justify-between gap-3 w-full text-left font-sans">
          <span>
            <span className="block" style={{ fontSize: 14, fontWeight: 500, color: '#0A1628' }}>
              {t("purchase.others.title", { n: proposals.length })}
            </span>
            <span className="block" style={{ fontSize: 12, color: '#4A4F63' }}>
              {t("purchase.others.subtitle")}
            </span>
          </span>
          <ChevronDown className="w-5 h-5 shrink-0 transition-transform duration-200 [[data-state=open]>&]:rotate-180" style={{ color: '#9A8F7A' }} />
        </CollapsibleTrigger>
      ) : (
        <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-secondary/30 transition-colors text-left">
          <h2 className="text-lg font-semibold text-primary flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-accent" />
            {t("searchDetail.proposals")}
          </h2>
          <div className="flex items-center gap-2">
            {proposals.length === 0 ? (
              <span style={{ fontSize: '13px', color: '#C9A84C', fontStyle: 'italic' }}>
                {t("searchDetail.noProposals")}
              </span>
            ) : (
              <>
                <span className="text-sm text-accent font-medium">
                  {proposals.length} proposition{proposals.length !== 1 ? "s" : ""}
                </span>
                {pendingProposals > 0 && (
                  <Badge className="bg-accent text-accent-foreground">
                    {pendingProposals} nouvelle{pendingProposals !== 1 ? "s" : ""}
                  </Badge>
                )}
                <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 [[data-state=open]>&]:rotate-180" />
              </>
            )}
          </div>
        </CollapsibleTrigger>
      )}
      {proposals.length > 0 && (
        <CollapsibleContent forceMount className="data-[state=closed]:hidden">
          <div className={purchased ? "pt-4" : "px-6 pb-6"}>
            <ProposalList
              proposals={proposals}
              isOwner
              searchId={id || ""}
              searchOwnerId={search.user_id}
              isPremium={userProfile?.is_premium || false}
              onProposalUpdate={() => {
                fetchProposals();
              }}
              buyrFirstName={(search.profiles?.full_name || "").trim().split(/\s+/)[0] || ""}
              shipRequest={shipRequest}
              confirmReceiptRequest={confirmReceiptRequest}
              refreshRequest={paymentsRefresh}
              active={active}
              onPaymentsChange={(m) => setSalePayments(m as typeof salePayments)}
            />
          </div>
        </CollapsibleContent>
      )}
    </Collapsible>
  );

  const purchasePanel = purchased && acceptedProposal ? (
    <PurchasePanel
      proposal={acceptedProposal}
      payment={purchasePayment}
      progress={progress}
      onConfirmReceipt={() => setConfirmReceiptRequest((n) => n + 1)}
      review={canReview(saleReview.sale, saleReview.myReview)
        ? { labelKey: saleReview.myReview ? "review.edit" : "review.leave", onOpen: () => setReviewOpen(true) }
        : null}
    />
  ) : null;

  const findrFirstName =
    (acceptedProposal?.findr_profile?.full_name || "").trim().split(/\s+/)[0] || t("buyrLabelCard.theFindr");
  const labelAction = buyrLabelAction(purchasePayment);
  const canProvideLabel = progress.step === 1 && (labelAction === "provide" || labelAction === "rejected");
  const resumeProposal = !purchased ? proposals.find((p) => p.status === "accepted_pending") : undefined;
  const bannerVariant = !isOwner || !paymentReturn.outcome
    ? null
    : paymentReturn.outcome === "annule"
      ? "cancel"
      : purchased
        ? "ok"
        : pollCount >= PURCHASE_POLL_MAX
          ? "slow"
          : "wait";
  const purchaseBanner = bannerVariant ? (
    <PurchaseReturnBanner
      variant={bannerVariant}
      name={findrFirstName}
      canProvideLabel={bannerVariant === "ok" && canProvideLabel && !!purchasePayment?.id}
      canResumePayment={!!resumeProposal}
      onClose={paymentReturn.dismiss}
      onAction={() => {
        if (bannerVariant === "ok" && purchasePayment?.id) {
          navigate(`/transaction/${purchasePayment.id}`);
        } else if (bannerVariant === "cancel" && resumeProposal) {
          // Même mécanisme que « À faire maintenant » : ProposalList ouvre la fenêtre de paiement.
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set("payer", resumeProposal.id);
              return next;
            },
            { replace: true },
          );
        }
      }}
    />
  ) : null;

  const userCard = (
    <div className="bg-card border border-border rounded-2xl p-6 mb-6">
      <h3
        className="mb-4 font-medium"
        style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8A8070' }}
      >
         {t("searchDetail.publishedBy")}
      </h3>
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(`/profil/${search.user_id}`)}
          className="shrink-0 hover:opacity-80 transition-opacity"
        >
          {search.profiles?.avatar_url ? (
            <img
              src={search.profiles.avatar_url}
              alt={search.profiles.full_name || "User"}
              className="w-14 h-14 rounded-full border-2 border-accent object-cover" loading="lazy"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
              {search.profiles?.full_name?.charAt(0) || "U"}
            </div>
          )}
        </button>
        <div>
          <div className="flex items-center gap-2">
            <p style={{ fontSize: '16px', fontWeight: 600, color: '#1B2A4A' }}>
               {search.profiles?.full_name || t("searchDetail.user")}
            </p>
            {search.profiles?.is_premium && (
              <span style={{ fontSize: '10px', color: '#C9A84C', backgroundColor: '#FDF6E8', borderRadius: '4px', padding: '2px 6px', fontWeight: 600 }}>
                 {t("searchDetail.topSeller")}
              </span>
            )}
          </div>

          {gamificationEnabled && (
            <div className="flex items-center gap-2 text-sm">
              <Star className="w-4 h-4 text-accent fill-accent" />
              <span style={{ fontWeight: 500, color: '#1B2A4A' }}>Niveau {search.profiles?.level || 1}</span>
              <span style={{ color: '#8A8070' }}>•</span>
              <span style={{ color: '#8A8070' }}>{search.profiles?.xp_points || 0} XP</span>
            </div>
          )}
          <div className="mt-0.5">
            <UserRatingInline userId={search.user_id} newLabel={t("reviewsPage.inline.new")} />
          </div>

          {responseHours !== null && (
            <p style={{ fontSize: '12px', color: '#6B6355', marginTop: '2px' }}>
               {t("searchDetail.respondsWithin", { hours: responseHours })}
            </p>
          )}

          <button
            onClick={() => navigate(`/profil/${search.user_id}`)}
            className="mt-1 hover:underline block"
            style={{ fontSize: '12px', color: '#C9A84C' }}
          >
             {t("searchDetail.fullProfile")}
          </button>
        </div>
      </div>
    </div>
  );

  const myAcceptedProposal =
    acceptedProposal && acceptedProposal.findr_id === user?.id ? acceptedProposal : null;
  const myPayment = myAcceptedProposal ? salePayments[myAcceptedProposal.id] : undefined;
  const buyrFirstName = (search.profiles?.full_name || "").trim().split(/\s+/)[0] || "";
  const saleDone =
    myAcceptedProposal?.status === "completed" || myPayment?.payment_status === "termine";
  const saleShipped =
    !saleDone && (!!myPayment?.shipped_at || ["expedie", "livre"].includes(myPayment?.payment_status ?? ""));
  const salePaid =
    !!myPayment &&
    ["paye_attente_etiquette", "etiquette_refusee", "paye_en_attente_reception", "expedie", "livre", "termine"].includes(
      myPayment.payment_status ?? "",
    );
  // Parcours étiquette : delivery_type n'existe jamais, aucun choix de livraison n'est attendu.
  const saleLabelFlow = !saleDone && !saleShipped && isLabelFlowSale(myPayment);
  const saleWaitingDelivery =
    !saleDone && !saleShipped && salePaid && !myPayment?.delivery_type && !saleLabelFlow;
  const labelDeadline = myPayment?.label_deadline_at
    ? new Date(myPayment.label_deadline_at).toLocaleString(i18n.language?.startsWith("en") ? "en-GB" : "fr-FR", { dateStyle: "long", timeStyle: "short" })
    : null;
  const labelBuyrName = buyrFirstName || t("transaction.theBuyr");
  const saleLabelText = !saleLabelFlow
    ? null
    : myPayment?.payment_status === "paye_en_attente_reception"
      ? t("searchDetail.saleLabelArrived")
      : !labelDeadline
        ? t("findrLabel.awaitingNoDate", { name: labelBuyrName })
        : myPayment?.payment_status === "etiquette_refusee"
          ? t("findrLabel.rejectedText", { name: labelBuyrName, date: labelDeadline })
          : t("findrLabel.awaitingText", { name: labelBuyrName, date: labelDeadline });
  // Ancien parcours : vente à expédier sans étiquette fournie par le buyr.
  const saleWaitingDeliveryOldFlow =
    saleWaitingDelivery && myPayment?.payment_status === "paye_en_attente_reception" && !myPayment?.label_provided_at;
  const waitingBuyrName = buyrFirstName || t("transaction.theBuyr");
  const canShip =
    myPayment?.payment_status === "paye_en_attente_reception" && !myPayment?.shipped_at && !!myPayment?.delivery_type;

  const saleStatusBlock = myAcceptedProposal && !isOwner ? (
    <div className="bg-accent/10 border border-accent/30 rounded-2xl p-6 mb-6">
      <h3 className="font-semibold text-accent mb-3">{t("searchDetail.saleInProgress")}</h3>
      <p className="text-sm text-muted-foreground">
        {saleDone
          ? t("searchDetail.saleDone")
          : saleShipped
            ? t("searchDetail.saleShipped", { name: buyrFirstName })
            : saleLabelText
              ? saleLabelText
            : saleWaitingDeliveryOldFlow
              ? t("searchDetail.saleWaitingDeliveryOldFlow", {
                  name: waitingBuyrName,
                  queName: /^[aeiouyhàâäéèêëîïôöùûü]/i.test(waitingBuyrName) ? `qu'${waitingBuyrName}` : `que ${waitingBuyrName}`,
                })
              : saleWaitingDelivery
              ? t("searchDetail.saleWaitingDelivery", { name: buyrFirstName })
              : t("searchDetail.saleBought", { name: buyrFirstName })}
      </p>
      {canShip && (
        <Button className="w-full mt-4" onClick={() => setShipRequest((n) => n + 1)}>
          {t("searchDetail.shipItem")}
        </Button>
      )}
      {myPayment?.id && (
        <Button
          variant="outline"
          className={`w-full ${canShip ? "mt-2" : "mt-4"}`}
          onClick={() => navigate(`/transaction/${myPayment.id}`)}
        >
          {t("transaction.viewTransaction")}
        </Button>
      )}
    </div>
  ) : null;

  const reservationStatusBlock = saleStatusBlock ?? (isReserved && !isOwner && !acceptedProposal ? (
    <div className="bg-accent/10 border border-accent/30 rounded-2xl p-6 mb-6">
      <div className="flex items-center gap-3 mb-3">
        <Lock className="w-5 h-5 text-accent" />
        <h3 className="font-semibold text-accent">{t("searchDetail.reserved")}</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        {canInteract
          ? t("searchDetail.reservedByYou")
          : t("searchDetail.reservedByOther")}
      </p>
    </div>
  ) : null);

  const actionsBlock = !isOwner && canInteract ? (
    <div className="bg-card border border-border rounded-2xl p-6">
      {!acceptedProposal && (
        <>
          <Button
            className="w-full gap-2 rounded-lg"
            style={{ height: '52px', fontSize: '15px', fontWeight: 600, backgroundColor: '#D9BB87', color: '#070E42' }}
            onClick={handleProposal}
          >
            <Tag className="w-5 h-5" />
             {t("searchDetail.makeProposal")}
          </Button>
          <p style={{ fontSize: '11px', color: '#8A8070', textAlign: 'center', marginTop: '4px' }}>
             {t("searchDetail.proposalHint")}
          </p>
        </>
      )}

      <Button
        variant="outline"
        className={`w-full gap-2 rounded-lg ${acceptedProposal ? "" : "mt-4"}`}
        style={{ height: '44px', fontSize: '14px', fontWeight: 500, backgroundColor: 'transparent', border: '1.5px solid #C9A84C', color: '#1B2A4A' }}
        onClick={handleContact}
      >
        <MessageCircle className="w-5 h-5" />
         {t("searchDetail.sendMessage")}
      </Button>

      {!hasExistingReservation && !isReserved && (
        <div className="flex items-center justify-center gap-1 mt-4">
          <button
            onClick={handleReservation}
            className="hover:underline"
            style={{ fontSize: '13px', color: '#C9A84C' }}
          >
             {t("searchDetail.requestReservation")}
          </button>
          <span title="La réservation bloque l'objet le temps de finaliser l'échange">
            <HelpCircle className="w-3.5 h-3.5" style={{ color: '#C9A84C' }} />
          </span>
        </div>
      )}

      {hasExistingReservation && !isReserved && (
        <div className="bg-secondary/50 rounded-xl p-3 text-center mt-4">
          <p className="text-sm text-muted-foreground">
            <CalendarClock className="w-4 h-4 inline mr-1" />
            Tu as déjà une demande de réservation en cours
          </p>
        </div>
      )}
    </div>
  ) : null;

  const hasAcceptedProposal = proposals.some(
    p => p.status === "accepted_pending" || p.status === "completed"
  );

  const reservationsHeader = (
    <>
      <h3 className="font-semibold text-primary flex items-center gap-2">
        <CalendarClock className="w-5 h-5 text-accent" />
        {t("searchDetail.reservationRequests")}
      </h3>
      <div className="flex items-center gap-2">
        <span className="text-sm text-accent font-medium">
          {reservations.filter(r => r.status === "pending" || r.status === "approved").length} réservation{reservations.filter(r => r.status === "pending" || r.status === "approved").length !== 1 ? "s" : ""}
        </span>
        {!hasAcceptedProposal && (
          <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 [[data-state=open]>&]:rotate-180" />
        )}
      </div>
    </>
  );

  const ownerReservationsBlock = !isOwner || (reservations.filter(r => r.status === "pending").length === 0 && !activeReservation) ? null : hasAcceptedProposal ? (
    <div className="bg-card border border-border rounded-2xl overflow-hidden opacity-80">
      <div className="flex items-center justify-between w-full p-6 cursor-not-allowed">
        {reservationsHeader}
      </div>
      <div className="px-6 pb-6">
        <p className="text-sm text-muted-foreground">
          {t("searchDetail.reservationLocked")}
        </p>
      </div>
    </div>
  ) : (
    <Collapsible defaultOpen className="bg-card border border-border rounded-2xl overflow-hidden">
      <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-secondary/30 transition-colors">
        {reservationsHeader}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-6 pb-6 space-y-4">
          {reservations
            .filter(r => r.status === "pending")
            .map(reservation => (
              <ReservationCard
                key={reservation.id}
                reservation={reservation}
                isOwner={true}
                searchTitle={search.title}
                onUpdate={() => {
                  fetchReservations();
                  fetchSearch();
                }}
              />
            ))}
          {activeReservation && (
            <>
              <h4 className="font-medium text-primary flex items-center gap-2 pt-2">
                <Lock className="w-4 h-4 text-accent" />
                {t("searchDetail.activeReservation")}
              </h4>
              <ReservationCard
                reservation={activeReservation}
                isOwner={true}
                searchTitle={search.title}
                onUpdate={() => {
                  fetchReservations();
                  fetchSearch();
                }}
              />
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );

  const trustBlock = (
    <div
      className="mt-6 flex items-start gap-3"
      style={{ backgroundColor: '#F5F0E8', border: '1px solid #C9A84C', borderRadius: '10px', padding: '12px 16px' }}
    >
      <Shield className="w-[18px] h-[18px] shrink-0 mt-0.5" style={{ color: '#C9A84C' }} />
      <div>
        <span style={{ fontSize: '13px', fontWeight: 500, color: '#1B2A4A' }}>
           {t("searchDetail.securePayment")}
        </span>
        <p style={{ fontSize: '11px', color: '#8A8070', fontStyle: 'italic', marginTop: '2px' }}>
           {t("searchDetail.fundsHeld")}
        </p>
      </div>
    </div>
  );

  const carousel = <SearchDetailCarousel search={search} activeReservation={activeReservation} isReserved={!!isReserved} purchased={purchased} />;

  return (
    <div className="min-h-screen bg-background">
      <main className="pt-28 pb-16">
        <div className="container mx-auto px-4">
          {purchaseBanner}
          {search.status === "active" && (
            <div className="mb-4 flex justify-end">
              <ShareSearchButton searchId={search.id} title={search.title} />
            </div>
          )}
          {/* ===== Desktop layout ===== */}
          <div className="hidden lg:grid lg:grid-cols-5 gap-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-3"
            >
              {carousel}
              {titleBlock}
              {badgesBlock}
              {descriptionBlock}
              {!isOwner && proposalsPanel}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="lg:col-span-2 self-start sticky"
              style={{ top: '90px' }}
            >
              {purchasePanel}
              {purchased && ownerProposalsCard(isDesktop)}
              {userCard}
              {reservationStatusBlock}
              {actionsBlock}
              {isOwner && !purchased && ownerProposalsCard(isDesktop)}
              {isOwner && ownerReservationsBlock && <div className="mt-6">{ownerReservationsBlock}</div>}
              {trustBlock}
            </motion.div>
          </div>

          {/* ===== Mobile layout ===== */}
          <div className={`lg:hidden ${!isOwner && canInteract ? "pb-[calc(157px+env(safe-area-inset-bottom))] min-[641px]:pb-[84px]" : ""}`}>
            {carousel}
            {titleBlock}
            {badgesBlock}
            {purchasePanel}
            {purchased && ownerProposalsCard(!isDesktop)}
            {reservationStatusBlock}
            {actionsBlock && <div className="mb-6">{actionsBlock}</div>}
            {descriptionBlock}
            {userCard}
            {isOwner && !purchased && ownerProposalsCard(!isDesktop)}
            {isOwner && ownerReservationsBlock && <div className="mt-6">{ownerReservationsBlock}</div>}
            {!isOwner && proposalsPanel}
            {trustBlock}
          </div>
        </div>
      </main>

      {/* Mobile fixed action bar */}
      {!isOwner && canInteract && !proposals.some((p) => p.status === "accepted_pending" || p.status === "completed") && (
        <div
          className="lg:hidden fixed bottom-[calc(73px+env(safe-area-inset-bottom))] min-[641px]:bottom-0 left-0 right-0 z-50 px-4 py-3"
          style={{ backgroundColor: '#070E42', boxShadow: '0 -4px 16px rgba(10,22,40,0.25)' }}
        >
          <Button
            onClick={handleProposal}
            className="w-full gap-2 rounded-lg"
            style={{ height: '48px', fontSize: '15px', fontWeight: 600, backgroundColor: '#D9BB87', color: '#070E42' }}
          >
            <Tag className="w-5 h-5" />
             {t("searchDetail.makeProposal")}
          </Button>
        </div>
      )}

      {/* Blocage : paiements non configurés */}
      <Dialog open={stripeGateOpen} onOpenChange={setStripeGateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
             <DialogTitle style={{ color: '#070E42' }}>{t("searchDetail.paymentsSetup")}</DialogTitle>
            <DialogDescription>
               {t("searchDetail.paymentsSetupText")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setStripeGateOpen(false)}>
               {t("searchDetail.later")}
            </Button>
            <Button
              onClick={startOnboarding}
              disabled={stripeLoading}
              style={{ backgroundColor: '#070E42', color: '#F5F0EA' }}
            >
              {stripeLoading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("common.redirecting")}</>
              ) : (
                 t("searchDetail.configurePayments")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {saleReview.sale && acceptedProposal && (
        <ReviewDialog
          reservationId={saleReview.sale.id}
          role="findr"
          otherName={(acceptedProposal.findr_profile?.full_name || "").trim().split(/\s+/)[0] || t("review.fallbackName.findr")}
          itemTitle={acceptedProposal.title}
          facts={saleFacts(saleReview.sale)}
          deadline={reviewDeadline(saleReview.sale)}
          existing={saleReview.myReview}
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          onDone={saleReview.reload}
        />
      )}

      <Footer />
    </div>
  );
};


export default SearchDetail;