import { useState, useEffect, useRef } from "react";
import CategoryGlyph from "@/components/CategoryGlyph";
import { useNavigate, Link, useSearchParams, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Star, Search, Plus, Crown, Wallet, Package, Heart, Clock, Euro, MapPin, Pencil, CreditCard, CheckCircle2, Loader2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { pendingEarnings, finalizedSales, profileCompletion } from "@/lib/accountMoney";
import { formatPrice } from "@/lib/fees";
import { useStripeConnect } from "@/hooks/useStripeConnect";
import NegativeBalanceBanner from "@/components/NegativeBalanceBanner";
import KeywordAlertsPanel from "@/components/KeywordAlertsPanel";
import TranslatedContent from "@/components/TranslatedContent";
import { isComingSoonCategory } from "@/lib/categories";
import { needsStripeOnboarding, shouldShowStripeActionBadge } from "@/lib/stripeOnboarding";
import { shouldShowShipFromActionBadge } from "@/lib/shipFrom";
import { buyrMustProvideLabel } from "@/lib/buyrLabelAction";
import { awaitsDeliveryChoice } from "@/lib/deliveryChoice";
import ShipFromCard from "@/components/ShipFromCard";
import { EmptySection, LoadError, RowSkeletons } from "@/components/MySpaceStates";
import TodoNowBlock, { useTodoItems, ACCOUNT_TODO_KINDS } from "@/components/TodoNowBlock";
import { resolveMySpaceLocation, MY_SPACE_SECTIONS, type MySpaceSection } from "@/lib/mySpaceSections";
import OngoingSalesBlock from "@/components/OngoingSalesBlock";
import { useTranslation } from "react-i18next";
import ContainedPhoto from "@/components/ContainedPhoto";
import BuyrSearchesPanel from "@/components/BuyrSearchesPanel";
import { useUnreadExchanges } from "@/hooks/useUnreadExchanges";
import { classifySearchTab, excludeWithdrawn } from "@/lib/buyrSearchRows";
import MessageEmailPreference from "@/components/MessageEmailPreference";

import { useMyProfile } from "@/hooks/useMyProfile";
import { useFindrSales, enrichProposals } from "@/hooks/useFindrSales";
import { useStripeOnboarding } from "@/hooks/useStripeOnboarding";
import StripeInfoDialog from "@/components/account/StripeInfoDialog";
import StripeStatus from "@/components/account/StripeStatus";
import PendingEarnings from "@/components/account/PendingEarnings";
import FinalizedSalesList from "@/components/account/FinalizedSalesList";
import FavoritesList from "@/components/account/FavoritesList";
import ProfileAbout from "@/components/account/ProfileAbout";
import EditProfileDialog from "@/components/account/EditProfileDialog";
import { ACCOUNT_CARD, ACCOUNT_CARD_STYLE, ACCOUNT_H2, ACCOUNT_H3 } from "@/components/account/ui";



interface SearchItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  budget_min: number | null;
  budget_max: number | null;
  status: string;
  created_at: string;
  image_url: string | null;
  urgency: string | null;
  proposal_count?: number;
  reservation_count?: number;
  accepted_count?: number;
  unread_count?: number;
  completed_at?: string | null;
  urgent_reason?: "reservation_pending" | "payment_pending" | "receipt_pending" | "delivery_choice" | "label_pending" | null;
  tab_status?: "active" | "ongoing" | "done" | "cancelled";
  findr_name?: string | null;
  final_amount?: number | null;
  finalized_at?: string | null;
  cancel_reason?: string | null;
  has_invoice?: boolean;
}

interface Evaluation {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  from_user: {
    full_name: string | null;
  } | null;
}



const MySpace = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const { profile, refetch: fetchProfile } = useMyProfile(user?.id);
  const [searches, setSearches] = useState<SearchItem[]>([]);
  const [loadingSearches, setLoadingSearches] = useState(true);
  const [searchesError, setSearchesError] = useState(false);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  // Repositionnement de la bannière
  const bannerAreaRef = useRef<HTMLDivElement>(null);
  const bannerFrameRef = useRef<HTMLDivElement>(null);
  const [bannerEditorOpen, setBannerEditorOpen] = useState(false);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null);
  const [bannerNatural, setBannerNatural] = useState<{ w: number; h: number } | null>(null);
  const [bannerFrame, setBannerFrame] = useState<{ w: number; h: number }>({ w: 600, h: 90 });
  const [bannerOffset, setBannerOffset] = useState({ x: 0, y: 0 });
  const bannerDragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const [gamificationEnabled, setGamificationEnabled] = useState(false);
  const [hasProposals, setHasProposals] = useState(false);
  const [findrActionCount, setFindrActionCount] = useState(0);
  const [actionProposals, setActionProposals] = useState<any[]>([]);
  const searchTabAutoSelected = useRef(false);
  const [findrActionByProposal, setFindrActionByProposal] = useState<Record<string, "dispute" | "ship">>({});
  const [hasCommission, setHasCommission] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const { sales: myProposals } = useFindrSales(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const unreadExchanges = useUnreadExchanges();
  const location = useLocation();
  const resolvedLocation = resolveMySpaceLocation(location.search, location.hash);
  const activeSection: MySpaceSection = resolvedLocation.section;
  const [searchTab, setSearchTab] = useState<"active" | "ongoing" | "done" | "cancelled">("active");
  useEffect(() => {
    if (!resolvedLocation.redirect) return;
    if (resolvedLocation.external) { navigate(resolvedLocation.external, { replace: true }); return; }
    navigate(
      { pathname: "/mon-espace", search: `?${resolvedLocation.search}`, hash: resolvedLocation.hash ? `#${resolvedLocation.hash}` : "" },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, location.hash]);
  const selectSection = (key: MySpaceSection, hash?: string) => {
    navigate(`/mon-espace?section=${key}${hash ? `#${hash}` : ""}`);
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };
  useEffect(() => {
    const id = resolvedLocation.redirect ? "" : resolvedLocation.hash;
    if (!id || !profile) return;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash, activeSection, !!profile]);

  const openEditProfile = () => setEditOpen(true);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/");
    }
  }, [user, loading, navigate]);

  const stripe = useStripeOnboarding({ userId: user?.id, profile, refetchProfile: fetchProfile, path: "/mon-espace" });



  useEffect(() => {
    if (user) {
      lastFocusRefresh.current = Date.now();
      fetchSearches();
      fetchEvaluations();
      fetchGamificationFlag();
      fetchActivityFlags();
      fetchFindrActions();
    }
  }, [user]);

  const fetchGamificationFlag = async () => {
    const { data } = await (supabase as any)
      .from("app_settings")
      .select("gamification_enabled")
      .maybeSingle();
    if (data) setGamificationEnabled(!!data.gamification_enabled);
  };


  const fetchFindrActions = async () => {
    if (!user) return;
    const { data, count } = await supabase
      .from("reservations")
      .select("proposal_id, dispute_open", { count: "exact" })
      .eq("findr_id", user.id)
      .or("dispute_open.eq.true,and(payment_status.eq.paye_en_attente_reception,delivery_type.not.is.null)");
    setFindrActionCount(count || 0);
    const map: Record<string, "dispute" | "ship"> = {};
    for (const r of data || []) if (r.proposal_id) map[r.proposal_id] = r.dispute_open ? "dispute" : "ship";
    setFindrActionByProposal(map);
    const ids = Object.keys(map);
    if (ids.length === 0) {
      setActionProposals([]);
      return;
    }
    const { data: rows } = await supabase
      .from("proposals")
      .select("id, title, description, proposed_price, image_urls, status, created_at, search_id, source_lang")
      .in("id", ids);
    setActionProposals(await enrichProposals(rows || []));
  };

  const refreshBadges = () => {
    fetchSearches();
    fetchFindrActions();
    fetchProfile();
  };

  const refreshRef = useRef(refreshBadges);
  refreshRef.current = refreshBadges;
  const lastFocusRefresh = useRef(Date.now());
  useEffect(() => {
    if (!user) return;
    let notificationRefreshTimer: ReturnType<typeof setTimeout> | undefined;
    const onFocus = () => {
      if (Date.now() - lastFocusRefresh.current < 60_000) return;
      lastFocusRefresh.current = Date.now();
      refreshRef.current();
    };
    window.addEventListener("focus", onFocus);
    const channel = supabase
      .channel(`myspace-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new.type === "new_message") return;
          clearTimeout(notificationRefreshTimer);
          notificationRefreshTimer = setTimeout(() => {
            notificationRefreshTimer = undefined;
            refreshRef.current();
          }, 3_000);
        }
      )
      .subscribe();
    return () => {
      clearTimeout(notificationRefreshTimer);
      window.removeEventListener("focus", onFocus);
      supabase.removeChannel(channel);
    };
  }, [user]);

  useEffect(() => {
    if (searchTabAutoSelected.current || searches.length === 0) return;
    searchTabAutoSelected.current = true;
    const todo = { active: 0, ongoing: 0, done: 0, cancelled: 0 } as Record<string, number>;
    for (const s of searches as any[]) if ((s.unread_count || 0) > 0 || s.urgent_reason) todo[s.tab_status ?? "active"]++;
    if (todo.active === 0) {
      const other = (["ongoing", "done", "cancelled"] as const).find((k) => todo[k] > 0);
      if (other) setSearchTab(other);
    }
  }, [searches]);

  const fetchActivityFlags = async () => {
    if (!user) return;
    const { count: propCount } = await supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("findr_id", user.id);
    setHasProposals((propCount || 0) > 0);
    const { count: comCount } = await supabase
      .from("proposals")
      .select("*", { count: "exact", head: true })
      .eq("findr_id", user.id)
      .eq("status", "completed");
    setHasCommission((comCount || 0) > 0);
  };



  const fetchSearches = async () => {
    if (!user) return;
    setSearchesError(false);
    const { data, error } = await supabase
      .from("searches")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) { setSearchesError(true); setLoadingSearches(false); return; }

    if (data) {
      const now = Date.now();
      const searchesWithCounts = await Promise.all(
        data.map(async (search) => {
          const { data: props } = await supabase
            .from("proposals")
            .select("id, status, updated_at")
            .eq("search_id", search.id)
            .neq("status", "withdrawn");

          const proposals = excludeWithdrawn(props || []);
          const proposalCount = proposals.length;
          const unreadCount = proposals.filter((p) => p.status === "pending").length;
          const acceptedCount = proposals.filter(
            (p) => p.status === "accepted_pending" || p.status === "completed"
          ).length;
          const paymentPending = proposals.some((p) => p.status === "accepted_pending");
          const completed = proposals
            .filter((p) => p.status === "completed")
            .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0];

          const { data: allReservations } = await supabase
            .from("reservations")
            .select(
              "id, created_at, updated_at, status, payment_status, findr_id, object_price, total_buyr_amount, dispute_reason, delivery_type, dispute_open, label_deadline_at, label_provided_at, ship_from"
            )
            .eq("search_id", search.id)
            .order("updated_at", { ascending: false });

          const allRes = allReservations || [];
          const reservationRows = allRes.filter((r) => r.status === "pending");
          const hasRecentReservation = reservationRows.some(
            (r) => now - new Date(r.created_at).getTime() < 48 * 3600 * 1000
          );

          const receiptPending = allRes.some((r) => (r.payment_status === "expedie" || r.payment_status === "livre") && !r.dispute_open);
          const deliveryChoicePending = allRes.some(
            (r) => awaitsDeliveryChoice(r)
          );
          const labelPending = allRes.some((r) => buyrMustProvideLabel(r as any));
          const urgent_reason: "reservation_pending" | "payment_pending" | "receipt_pending" | "delivery_choice" | "label_pending" | null =
            hasRecentReservation
              ? "reservation_pending"
              : paymentPending
              ? "payment_pending"
              : labelPending
              ? "label_pending"
              : deliveryChoicePending
              ? "delivery_choice"
              : receiptPending
              ? "receipt_pending"
              : null;

          const paid = allRes.find((r) =>
            ["paye_attente_etiquette", "etiquette_refusee", "paye_en_attente_reception", "expedie", "livre", "versement_en_revue", "termine", "annule"].includes(
              r.payment_status ?? ""
            )
          );
          const ps = paid?.payment_status ?? null;

          const tab_status = classifySearchTab(ps);

          let findr_name: string | null = null;
          if (paid?.findr_id && (tab_status === "done" || tab_status === "cancelled")) {
            const { data: findrProfile } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("user_id", paid.findr_id)
              .maybeSingle();
            findr_name = findrProfile?.full_name?.split(" ")[0] || null;
          }

          return {
            ...search,
            proposal_count: proposalCount,
            unread_count: unreadCount,
            accepted_count: acceptedCount,
            completed_at: completed?.updated_at || null,
            reservation_count: reservationRows.length,
            urgent_reason,
            tab_status,
            findr_name,
            final_amount: paid?.total_buyr_amount ?? paid?.object_price ?? null,
            transaction_id: paid?.id ?? null,
            finalized_at: paid?.updated_at || null,
            cancel_reason: paid?.dispute_reason || null,
            has_invoice: tab_status === "done",
            paid_status: ps,
            payment_pending: paymentPending,
            pay_proposal_id: proposals.find((p) => p.status === "accepted_pending")?.id ?? null,
            recent_reservation: hasRecentReservation,
            label_pending: labelPending,
            receipt_pending: receiptPending,
          };
        })
      );

      // Sort: urgent first, then unread, then most recent
      searchesWithCounts.sort((a, b) => {
        const aU = a.urgent_reason ? 2 : (a.unread_count || 0) > 0 ? 1 : 0;
        const bU = b.urgent_reason ? 2 : (b.unread_count || 0) > 0 ? 1 : 0;
        if (aU !== bU) return bU - aU;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      setSearches(searchesWithCounts);
    }
    setLoadingSearches(false);
  };

  const fetchEvaluations = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("evaluations")
      .select(`
        *,
        from_user:profiles!evaluations_from_user_id_fkey(full_name)
      `)
      .eq("to_user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setEvaluations(data as any);
  };


  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: t("mySpace.fileTooLarge"), description: t("mySpace.max5"), variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("search-images").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("search-images").getPublicUrl(path);
      const { error: updErr } = await supabase.from("profiles").update({ avatar_url: pub.publicUrl }).eq("user_id", user.id);
      if (updErr) throw updErr;
      await fetchProfile();
      toast({ title: t("mySpace.photoUpdated") });
    } catch (err: any) {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };
  const bannerCoverScale = () => {
    if (!bannerNatural) return 1;
    return Math.max(bannerFrame.w / bannerNatural.w, bannerFrame.h / bannerNatural.h);
  };

  const clampBannerOffset = (x: number, y: number) => {
    const scale = bannerCoverScale();
    if (!bannerNatural) return { x: 0, y: 0 };
    const dispW = bannerNatural.w * scale;
    const dispH = bannerNatural.h * scale;
    const minX = Math.min(0, bannerFrame.w - dispW);
    const minY = Math.min(0, bannerFrame.h - dispH);
    return {
      x: Math.max(minX, Math.min(0, x)),
      y: Math.max(minY, Math.min(0, y)),
    };
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: t("mySpace.fileTooLarge"), description: t("mySpace.max8"), variant: "destructive" });
      if (bannerInputRef.current) bannerInputRef.current.value = "";
      return;
    }
    // Conserve le format exact du cadre bannière affiché
    const areaW = bannerAreaRef.current?.offsetWidth || 900;
    const areaH = bannerAreaRef.current?.offsetHeight || 90;
    const previewW = Math.min(620, areaW);
    setBannerFrame({ w: previewW, h: Math.round((previewW * areaH) / areaW) });
    setBannerNatural(null);
    setBannerOffset({ x: 0, y: 0 });
    setBannerFile(file);
    if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    setBannerPreviewUrl(URL.createObjectURL(file));
    setBannerEditorOpen(true);
    if (bannerInputRef.current) bannerInputRef.current.value = "";
  };

  const handleBannerImageLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const nat = { w: img.naturalWidth, h: img.naturalHeight };
    setBannerNatural(nat);
    const scale = Math.max(bannerFrame.w / nat.w, bannerFrame.h / nat.h);
    setBannerOffset({
      x: (bannerFrame.w - nat.w * scale) / 2,
      y: (bannerFrame.h - nat.h * scale) / 2,
    });
  };

  const startBannerDrag = (clientX: number, clientY: number) => {
    bannerDragRef.current = { px: clientX, py: clientY, ox: bannerOffset.x, oy: bannerOffset.y };
  };

  const moveBannerDrag = (clientX: number, clientY: number) => {
    const d = bannerDragRef.current;
    if (!d) return;
    setBannerOffset(clampBannerOffset(d.ox + (clientX - d.px), d.oy + (clientY - d.py)));
  };

  const endBannerDrag = () => {
    bannerDragRef.current = null;
  };

  const closeBannerEditor = () => {
    setBannerEditorOpen(false);
    setBannerFile(null);
    setBannerNatural(null);
    if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    setBannerPreviewUrl(null);
  };

  const handleBannerConfirm = async () => {
    if (!bannerFile || !bannerPreviewUrl || !bannerNatural || !user) return;
    setUploadingBanner(true);
    try {
      const scale = bannerCoverScale();
      const sx = Math.max(0, -bannerOffset.x / scale);
      const sy = Math.max(0, -bannerOffset.y / scale);
      const sw = Math.min(bannerNatural.w - sx, bannerFrame.w / scale);
      const sh = Math.min(bannerNatural.h - sy, bannerFrame.h / scale);

      const outW = 1600;
      const outH = Math.max(1, Math.round((outW * bannerFrame.h) / bannerFrame.w));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error(t("mySpace.ui.canvasError"));

      const image = new Image();
      image.src = bannerPreviewUrl;
      await new Promise<void>((resolve, reject) => {
        if (image.complete) return resolve();
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(t("mySpace.ui.imageError")));
      });
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outW, outH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );
      if (!blob) throw new Error(t("mySpace.ui.exportError"));

      const path = `${user.id}/banner-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from("search-images")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("search-images").getPublicUrl(path);
      const { error: updErr } = await (supabase.from("profiles") as any)
        .update({ banner_url: pub.publicUrl })
        .eq("user_id", user.id);
      if (updErr) throw updErr;
      await fetchProfile();
      toast({ title: t("mySpace.bannerUpdated") });
      closeBannerEditor();
    } catch (err: any) {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleRemoveBanner = async () => {
    if (!user) return;
    const { error } = await (supabase.from("profiles") as any).update({ banner_url: null }).eq("user_id", user.id);
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
      return;
    }
    await fetchProfile();
    toast({ title: t("mySpace.bannerRemoved") });
  };

  const { items: todoItems, error: todoError, retry: retryTodos } = useTodoItems(user?.id, profile);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2" style={{ borderColor: '#070E42' }}></div>
      </div>
    );
  }

  if (!user || !profile) {
    return null;
  }

  const sectionCounts: Record<MySpaceSection, { n: number; gold: boolean }> = {
    recherches: { n: searches.filter((x: any) => classifySearchTab(x.paid_status ?? null) === "active").length, gold: false },
    compte: { n: (todoItems || []).filter((it) => ACCOUNT_TODO_KINDS.includes(it.kind)).length, gold: true },
  };

  const averageRating = evaluations.length > 0
    ? (evaluations.reduce((acc, e) => acc + e.rating, 0) / evaluations.length).toFixed(1)
    : "N/A";

  return (
    <div className="min-h-screen max-[640px]:pb-4" style={{ backgroundColor: '#F5F1E8' }}>
      <Navbar />
      
      <main className="pt-24 pb-16">
        <div className="px-6 md:px-12 lg:px-16 mx-auto">
          {stripe.banner && (
            <div role="status" className="mb-6 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border border-success/40 bg-success/10">
              <p className="text-sm font-medium text-success">{t("mySpace.stripeCompleteBanner")}</p>
              <div className="flex items-center gap-4">
                <button type="button" className="text-sm font-semibold underline text-success" onClick={() => selectSection("compte", "paiements")}>
                  {t("mySpace.stripeCompleteLink")}
                </button>
                <button type="button" aria-label={t("mySpace.stripeCompleteClose")} className="text-lg leading-none text-success" onClick={stripe.dismissBanner}>
                  ×
                </button>
              </div>
            </div>
          )}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Profile Header */}
            {(() => {
              const xpPerLevel = 500;
              const currentLevelXp = (profile.level - 1) * xpPerLevel;
              const nextLevelXp = profile.level * xpPerLevel;
              const xpInLevel = Math.max(0, profile.xp_points - currentLevelXp);
              const progressPct = Math.min(100, (xpInLevel / xpPerLevel) * 100);
              const firstLetter = (profile.full_name?.trim().charAt(0) || user.email?.charAt(0) || "U").toUpperCase();
              return (
            <div
              className="relative mb-8"
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 14,
                border: "1px solid rgba(10,22,40,0.08)",
                overflow: "hidden",
              }}
            >
              <div className="relative" style={{ padding: 32, paddingTop: 24 }}>
              <div className="relative flex flex-col md:flex-row items-start gap-6" style={{ zIndex: 1 }}>
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />

              {/* Avatar with hover overlay — pulled up to overlap banner */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                title={t("mySpace.ui.changePhoto")} aria-label={t("mySpace.ui.changePhoto")}
                className="group relative flex-shrink-0 rounded-full overflow-hidden"
                style={{ width: 108, height: 108 }}
              >
                <Avatar className="w-[108px] h-[108px]" style={{ border: '4px solid #FFFFFF', boxShadow: '0 0 0 3px #D9BB87' }}>
                  <AvatarImage src={profile.avatar_url || undefined} className="object-cover" />
                  <AvatarFallback
                    style={{
                      backgroundColor: '#070E42',
                      color: '#D9BB87',
                      fontFamily: "'Playfair Display', Georgia, serif",
                      fontStyle: 'italic',
                      fontWeight: 700,
                      fontSize: 44,
                    }}
                  >
                    {firstLetter}
                  </AvatarFallback>
                </Avatar>
                <div
                  className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full"
                  style={{ backgroundColor: 'rgba(10,22,40,0.6)' }}
                >
                  <Pencil className="w-4 h-4" style={{ color: '#FFFFFF' }} />
                </div>
              </button>




              <div className="flex-1 min-w-0">
                {/* a. Name + status badges + email verified */}
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl font-display font-bold" style={{ color: '#1B2A4A' }}>
                    {profile.full_name || t("mySpace.ui.defaultUser")}
                  </h1>
                  {(user as any)?.email_confirmed_at && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        color: '#1B7A4A',
                        backgroundColor: 'rgba(27,122,74,0.08)',
                        border: '1px solid rgba(27,122,74,0.25)',
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontWeight: 500,
                      }}
                    >
                      ✓ {t("mySpace.ui.emailVerified")}
                    </span>
                  )}
                </div>

                {/* b. Rating line */}
                <div className="flex items-center gap-2 mt-2">
                  {evaluations.length === 0 ? (
                    <span style={{ fontSize: 12, color: '#6B7280' }}>{t("mySpace.ui.noReviews")}</span>
                  ) : (
                    <>
                      <div className="flex">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className="w-4 h-4"
                            style={{
                              color: i < Math.round(Number(averageRating)) ? '#D9BB87' : '#E5E1D8',
                              fill: i < Math.round(Number(averageRating)) ? '#D9BB87' : 'transparent',
                            }}
                          />
                        ))}
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#070E42' }}>
                        {averageRating}
                      </span>
                      <span className="text-xs" style={{ color: '#6B7280' }}>
                        {t("mySpace.ui.reviewCount", { count: evaluations.length })}
                      </span>
                    </>
                  )}
                  <Link
                    to={`/profil/${user?.id}/evaluations`}
                    className="text-xs underline-offset-4 hover:underline inline-flex items-center min-h-11"
                    style={{ color: '#070E42', fontWeight: 500 }}
                  >
                    {t("mySpace.tabs.seeReviews")} →
                  </Link>
                </div>

                {/* c. À propos — bio */}
                {(
                <div className="mt-5">
                  <h3
                    className="text-xs font-semibold uppercase tracking-wider mb-2"
                    style={{ color: '#6B4F12', letterSpacing: '0.08em' }}
                  >
                    {t("mySpace.ui.about")}
                  </h3>
                  {profile.bio ? (
                    <div
                      className="rounded-xl p-5"
                      style={{ backgroundColor: '#FAF7F2', border: '1px solid #ECE6DA' }}
                    >
                      <p className="text-sm leading-relaxed" style={{ color: '#374151' }}>
                        {profile.bio}
                      </p>
                    </div>
                  ) : (
                    <div
                      style={{
                        backgroundColor: '#FFFFFF',
                        border: '1.5px dashed #D4CCBC',
                        borderRadius: 10,
                        padding: 16,
                      }}
                    >
                      <p style={{ fontSize: 13, color: '#6B6259', display: 'flex', alignItems: 'center', gap: 8 }}>
                        {t("mySpace.ui.addBioHint")}
                      </p>
                      <button
                        type="button"
                        onClick={openEditProfile}
                        className="mt-3 transition-colors min-h-11"
                        style={{
                          backgroundColor: '#D9BB87',
                          border: '1.5px solid #D9BB87',
                          color: '#070E42',
                          fontSize: 12,
                          borderRadius: 999,
                          padding: '6px 16px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        + {t("mySpace.ui.addBio")}
                      </button>
                    </div>
                  )}
                </div>

                )}

                {/* f. Edit profile button — bottom */}
                <button
                  type="button"
                  onClick={openEditProfile}
                  className="mt-5 inline-flex items-center gap-1.5 transition-colors min-h-11"
                  style={{
                    border: '1.5px solid #070E42',
                    color: '#070E42',
                    fontSize: 12,
                    padding: '6px 16px',
                    borderRadius: 999,
                    backgroundColor: 'transparent',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <Pencil className="w-3 h-3" />
                  {t("mySpace.ui.editProfile")}
                </button>
              </div>
              </div>

              </div>

              </div>
              );
            })()}

            {/* Separator */}
            <div className="border-b mb-6" style={{ borderColor: '#E5E1D8' }} />

            {(<>
            <TodoNowBlock
              items={todoItems}
              error={todoError}
              onRetry={retryTodos}
              onStripe={stripe.openModal}
              onShipFrom={() => {
                selectSection("compte", "adresse");
              }}
            />

            <OngoingSalesBlock userId={user.id} />
            </>)}

            <StripeInfoDialog stripe={stripe} />

            {/* Navigation entre les rubriques */}
            <nav aria-label={t("mySpace.sections.nav")} className="mb-6 border-b max-[640px]:hidden" style={{ borderColor: "#E5E1D8" }}>
              <ul className="flex gap-1 overflow-x-auto whitespace-nowrap sm:gap-4" style={{ scrollbarWidth: "none" }}>
                {MY_SPACE_SECTIONS.map((key) => {
                  const selected = activeSection === key;
                  const { n, gold } = sectionCounts[key];
                  const label = t(`mySpace.sections.${{ recherches: "searches", compte: "account" }[key]}`);
                  return (
                    <li key={key} className="shrink-0">
                      <Link
                        to={`/mon-espace?section=${key}`}
                        aria-current={selected ? "page" : undefined}
                        className="inline-flex min-h-[44px] items-center gap-2 px-2 text-sm rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                        style={{
                          color: "#070E42",
                          fontWeight: selected ? 600 : 500,
                          borderBottom: `2px solid ${selected ? "#D9BB87" : "transparent"}`,
                          marginBottom: -1,
                          outlineColor: "#070E42",
                        }}
                      >
                        {label}
                        {n > 0 && (
                          <span
                            aria-label={t(gold ? "mySpace.sections.actionCount" : "mySpace.sections.plainCount", { count: n })}
                            className="inline-flex items-center justify-center rounded-full"
                            style={gold
                              ? { backgroundColor: "#D9BB87", color: "#070E42", fontSize: 12, fontWeight: 600, minWidth: 20, height: 20, padding: "0 6px" }
                              : { color: "#4B5563", fontSize: 13, fontWeight: 500 }}
                          >
                            {n > 99 ? "99+" : n}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div>
            {activeSection === "compte" && (
              <div className="w-full space-y-6">
                <ProfileAbout profile={profile} onEdit={openEditProfile} />

                <section id="paiements" aria-labelledby="payments-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
                  <h2 id="payments-heading" className="mb-1" style={ACCOUNT_H2}>{t("mySpace.account.paymentsTitle")}</h2>
                  <p className="text-sm mb-3" style={{ color: "#4B5563" }}>{t("mySpace.payments.description")}</p>
                  <StripeStatus profile={profile} stripe={stripe} />

                  <div className="mt-5 space-y-3">
                    {user && <NegativeBalanceBanner userId={user.id} negativeBalance={Number(profile?.negative_balance ?? 0)} />}
                    <PendingEarnings amount={pendingEarnings(myProposals)} />
                  </div>

                  <h3 className="mt-6 mb-2" style={ACCOUNT_H3}>{t("mySpace.account.finalizedTitle")}</h3>
                  <FinalizedSalesList sales={finalizedSales(myProposals)} />
                  <p className="text-xs mt-4" style={{ color: "#4B5563" }}>{t("mySpace.account.bankDelay")}</p>
                </section>

                <section id="adresse" className="scroll-mt-28">
                  <ShipFromCard key={profile.ship_from_updated_at ?? "new"} profile={profile} onSaved={fetchProfile} />
                </section>

                <MessageEmailPreference enabled={profile.notify_message_emails ?? true} onSaved={fetchProfile} />

                <section id="favoris" aria-labelledby="fav-section-heading" className={ACCOUNT_CARD} style={ACCOUNT_CARD_STYLE}>
                  <h2 id="fav-section-heading" className="mb-4" style={ACCOUNT_H2}>{t("mySpace.account.favTitle")}</h2>
                  <h3 className="mb-3" style={ACCOUNT_H3}>{t("mySpace.tabs.favoritesTitle")}</h3>
                  <FavoritesList userId={user.id} />
                  <div className="pt-6 mt-6 border-t" style={{ borderColor: "#E5E1D8" }}>
                    <h3 className="mb-3" style={ACCOUNT_H3}>{t("keywordAlerts.title")}</h3>
                    <KeywordAlertsPanel />
                  </div>
                </section>
              </div>
            )}

            {activeSection === "recherches" && (
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 style={{ fontSize: 18, fontWeight: 600, color: "#070E42" }}>
                      {t("mySpace.ui.mySearchesTitle")}
                    </h2>
                    <div style={{ width: 60, height: 2, backgroundColor: "#D9BB87", borderRadius: 2, marginTop: 8 }} />
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to="/poster"
                      className="inline-flex items-center transition-colors min-h-11"
                      style={{
                        backgroundColor: "#1B2A4A",
                        color: "#FFFFFF",
                        borderRadius: 8,
                        padding: "10px 18px",
                        fontSize: 13,
                        fontWeight: 500,
                        textDecoration: "none",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#243d6b")}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#1B2A4A")}
                    >
                      <span style={{ fontSize: 16, marginRight: 6, lineHeight: 1 }}>+</span>
                      {t("mySpace.ui.postSearch")}
                    </Link>
                  </div>
                </div>

                {searchesError ? (
                  <LoadError onRetry={() => { setLoadingSearches(true); fetchSearches(); }} />
                ) : loadingSearches ? (
                  <RowSkeletons />
                ) : searches.length === 0 ? (
                  <EmptySection title={t("mySpace.states.noSearchesTitle")} text={t("mySpace.states.noSearchesText")} to="/poster" cta={t("mySpace.states.noSearchesCta")} />
                ) : (
                  <BuyrSearchesPanel searches={searches as any} tab={searchTab} onTabChange={setSearchTab} />
                )}
              </div>
            )}
            </div>


          </motion.div>
        </div>
      </main>

      <Footer />

      <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} profile={profile} onSaved={fetchProfile} />
    </div>
  );
};

export default MySpace;
