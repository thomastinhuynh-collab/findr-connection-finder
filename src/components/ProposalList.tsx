import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { 
  CheckCircle2, 
  XCircle, 
  MessageCircle, 
  ExternalLink, 
  CreditCard,
  Shield, 
  Loader2, 
  Euro,
  Package,
  Clock,
  Crown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Eye,
  Image as ImageIcon,
  Truck,
  AlertTriangle,

} from "lucide-react";
import { trackingUrl } from "@/lib/tracking";
import { UserRatingInline } from "@/components/RatingInline";
import { normalizeTrackingNumber, validateTrackingNumber, cancellationDays, type TrackingError } from "@/lib/trackingValidation";
import { isAwaitingFirstScan, scanCancelUnlockAt } from "@/lib/scanDeadline";
import TrackingRecognition from "@/components/TrackingRecognition";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import DisputeBanner from "@/components/DisputeBanner";
import DisputeDialog from "@/components/DisputeDialog";
import { useTranslation } from "react-i18next";
import { formatPrice, computeFees } from "@/lib/fees";
import ShippingEstimate from "@/components/ShippingEstimate";
import ServiceFeeLabel from "@/components/ServiceFeeLabel";
import { isLabelFlowSale } from "@/lib/deliveryChoice";
import { isAwaitingBuyrLabel, showConfirmAfterShipping, showTransactionLink } from "@/lib/buyrLabelAction";
import BuyrLabelActionBox from "@/components/BuyrLabelActionBox";
import TranslatedContent from "@/components/TranslatedContent";
import DeliveryChoicePicker, {
  DeliveryAddress,
  DeliveryRelayPoint,
} from "@/components/DeliveryChoicePicker";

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
  source_lang?: string | null;
  parcel_weight_kg?: number | null;
  findr_profile?: {
    full_name: string | null;
    avatar_url: string | null;
    is_premium: boolean | null;
  };
}

interface ReservationPayment {
  id: string;
  proposal_id: string | null;
  payment_status: string | null;
  object_price: number | null;
  buyr_fee: number | null;
  total_buyr_amount: number | null;
  findr_payout_amount: number | null;
  tracking_number?: string | null;
  tracking_recognized?: boolean;
  tracking_review_notified_at?: string | null;
  carrier?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  tracking_status?: string | null;
  accepted_at?: string | null;
  created_at?: string | null;
  dispute_status?: string | null;
  dispute_reason?: string | null;
  dispute_description?: string | null;
  delivery_type?: string | null;
  label_provided_at?: string | null;
  label_deadline_at?: string | null;
  delivery_address?: DeliveryAddress | null;
  delivery_relay_point?: DeliveryRelayPoint | null;
  ship_from?: { street?: string | null; postal_code?: string | null; city?: string | null } | null;
}


interface ProposalListProps {
  proposals: Proposal[];
  isOwner: boolean;
  searchId: string;
  searchOwnerId: string;
  isPremium: boolean;
  onProposalUpdate: () => void;
  buyrFirstName?: string;
  shipRequest?: number;
  /** Compteur : ouvre la confirmation de réception de la proposition retenue (bloc « Ton achat »). */
  confirmReceiptRequest?: number;
  /** Compteur : relit les paiements (retour de Stripe, en attente du webhook). */
  refreshRequest?: number;
  /** Faux pour l'exemplaire de la mise en page masquée : il ignore les demandes d'ouverture. */
  active?: boolean;
  onPaymentsChange?: (payments: Record<string, ReservationPayment>) => void;
}


const ProposalList = ({ 
  proposals, 
  isOwner, 
  searchId,
  searchOwnerId,
  isPremium,
  onProposalUpdate,
  buyrFirstName = "",
  shipRequest = 0,
  confirmReceiptRequest = 0,
  refreshRequest = 0,
  active = true,
  onPaymentsChange,
}: ProposalListProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmReceiptDialog, setConfirmReceiptDialog] = useState(false);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [payments, setPayments] = useState<Record<string, ReservationPayment>>({});
  const [shipDialogOpen, setShipDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingError, setTrackingError] = useState<TrackingError | null>(null);
  const [carrier, setCarrier] = useState("");
  const [showOthers, setShowOthers] = useState(false);

  // Check if current user is the findr of the selected proposal
  const isCurrentUserFindr = selectedProposal && user?.id === selectedProposal.findr_id;

  const getFees = computeFees;

  const fetchPayments = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("reservations")
      .select("id, proposal_id, payment_status, object_price, buyr_fee, total_buyr_amount, findr_payout_amount, tracking_number, tracking_recognized, tracking_review_notified_at, carrier, shipped_at, delivered_at, tracking_status, accepted_at, created_at, dispute_status, dispute_reason, dispute_description, delivery_type, label_provided_at, label_deadline_at, delivery_address, delivery_relay_point, ship_from")
      .eq("search_id", searchId);
    const map: Record<string, ReservationPayment> = {};
    (data || []).forEach((r: any) => {
      if (r.proposal_id) map[r.proposal_id] = r as ReservationPayment;
    });
    setPayments(map);
    onPaymentsChange?.(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchId, user]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  useEffect(() => {
    if (refreshRequest) fetchPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshRequest]);

  // Ouverture de la confirmation de réception demandée depuis le bloc « Ton achat »
  useEffect(() => {
    if (!confirmReceiptRequest || !active || !user || !isOwner) return;
    const retained = proposals.find((p) => p.status === "accepted_pending" || p.status === "completed");
    if (!retained) return;
    setSelectedProposal(retained);
    setConfirmReceiptDialog(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmReceiptRequest]);

  // Ouverture de la fenêtre d'expédition demandée depuis la fiche de la recherche
  useEffect(() => {
    if (!shipRequest || !user) return;
    const mine = proposals.find(
      (p) => p.findr_id === user.id && (p.status === "accepted_pending" || p.status === "completed"),
    );
    if (!mine) return;
    setSelectedProposal(mine);
    setShipDialogOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipRequest]);

  // Ouverture de la fenêtre de paiement demandée depuis « À faire maintenant » (?payer=<proposition>)
  const [payParams, setPayParams] = useSearchParams();
  const payRequest = payParams.get("payer");
  useEffect(() => {
    if (!payRequest || !active || !user || !isOwner) return;
    const target = proposals.find((p) => p.id === payRequest && p.status === "accepted_pending");
    if (!target) return;
    setSelectedProposal(target);
    setPaymentDialogOpen(true);
    const next = new URLSearchParams(payParams);
    next.delete("payer");
    setPayParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payRequest, proposals, user, isOwner, active]);

  const handleAccept = async (proposal: Proposal) => {
    setSelectedProposal(proposal);
    setPaymentDialogOpen(true);
  };


  const DAY = 24 * 60 * 60 * 1000;

  // Le buyr peut demander l'annulation : 5 jours sans expédition,
  // ou 10 jours après une expédition jamais livrée.
  const cancelUnlockAt = (p?: ReservationPayment) => {
    // Parcours étiquette : la règle des 5 jours ne s'applique pas (annulation libre avant l'étiquette).
    if (isAwaitingBuyrLabel(p)) return null;
    // Étiquette fournie, aucun scan : droit d'annuler 5 jours après l'étiquette.
    if (isAwaitingFirstScan(p)) return scanCancelUnlockAt(p);
    if (!p || (!["paye_attente_etiquette", "etiquette_refusee", "paye_en_attente_reception", "expedie", "livre"].includes(p.payment_status ?? "") && !(p.payment_status === "versement_en_revue" && p.tracking_review_notified_at))) return null;
    if (p.shipped_at) return new Date(p.shipped_at).getTime() + cancellationDays(p.tracking_recognized) * DAY;
    const since = new Date(p.accepted_at ?? p.created_at ?? Date.now()).getTime();
    return since + 5 * DAY;
  };

  const canBuyrCancel = (p?: ReservationPayment) => {
    const unlock = cancelUnlockAt(p);
    return unlock !== null && Date.now() >= unlock;
  };

  // Compte à rebours lisible avant l'ouverture du droit d'annulation.
  const cancelCountdown = (p?: ReservationPayment) => {
    const unlock = cancelUnlockAt(p);
    if (unlock === null) return null;
    const remaining = unlock - Date.now();
    if (remaining <= 0) return null;
    const days = Math.floor(remaining / DAY);
    const hours = Math.floor((remaining % DAY) / (60 * 60 * 1000));
    const delay = days > 0
      ? `${t("proposal.delayDays", { count: days })}${hours > 0 ? t("proposal.delayAndHours", { hours }) : ""}`
      : t("proposal.delayHours", { count: Math.max(hours, 1) });
    if (isAwaitingFirstScan(p)) return t("proposal.countdownNoScan", { delay });
    return p?.shipped_at
      ? t("proposal.countdownShipped", { delay })
      : t("proposal.countdownNotShipped", { delay });
  };


  const handleMarkShipped = async () => {
    const reservation = selectedProposal ? payments[selectedProposal.id] : null;
    if (!reservation) return;
    const invalid = validateTrackingNumber(trackingNumber, carrier);
    setTrackingError(invalid);
    if (invalid) return;
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("mark-shipped", {
        body: {
          reservationId: reservation.id,
          trackingNumber: normalizeTrackingNumber(trackingNumber),
          carrier: carrier.trim(),
        },
      });
      const payload = error?.context instanceof Response ? await error.context.json().catch(() => null) : data;
      if (payload?.errorCode) { setTrackingError(payload.errorCode); return; }
      if (error || data?.error) throw new Error(data?.error ?? error?.message);
      toast({ title: t("proposal.shippedTitle"), description: t("proposal.shippedDesc") });
      setShipDialogOpen(false);
      setTrackingNumber("");
      setCarrier("");
      fetchPayments();
    } catch (e: any) {
      toast({ title: t("common.error"), description: e?.message ?? t("proposal.shipError"), variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelRefund = async () => {
    const reservation = selectedProposal ? payments[selectedProposal.id] : null;
    if (!reservation) return;
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("cancel-reservation-refund", {
        body: { reservationId: reservation.id },
      });
      if (error || (data as any)?.error) throw new Error((data as any)?.error ?? error?.message);
      toast({ title: t("proposal.cancelConfirmedTitle"), description: t("proposal.cancelConfirmedDesc") });
      setCancelDialogOpen(false);
      fetchPayments();
      onProposalUpdate();
    } catch (e: any) {
      toast({ title: t("common.error"), description: e?.message ?? t("proposal.cancelError"), variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (proposal: Proposal) => {
    try {
      const { error } = await supabase
        .from("proposals")
        .update({ status: "rejected" })
        .eq("id", proposal.id);

      if (error) throw error;

      // La notification cite la recherche (pas le titre marque/état de la proposition) et ouvre la conversation.
      const { data: rejectedSearch } = await supabase.from("searches").select("title").eq("id", searchId).maybeSingle();
      await supabase
        .rpc("create_notification", {
          _user_id: proposal.findr_id,
          _type: "proposal_rejected",
          _title: "Proposition refusée",
          _message: rejectedSearch?.title
            ? `Ta proposition pour « ${rejectedSearch.title} » a été refusée.`
            : "Ta proposition a été refusée.",
          _link: `/messagerie/${searchId}?with=${searchOwnerId}`
        });

      toast({
        title: t("proposal.rejectedTitle"),
        description: t("proposal.rejectedDesc"),
      });
      
      onProposalUpdate();
    } catch (error) {
      console.error("Error rejecting proposal:", error);
      toast({
        title: t("common.error"),
        description: t("proposal.rejectError"),
        variant: "destructive",
      });
    }
  };

  const handlePayment = async () => {
    if (!selectedProposal) return;
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-payment-checkout", {
        body: { proposalId: selectedProposal.id, origin: window.location.origin },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.url) throw new Error(t("proposal.paymentLinkUnavailable"));
      window.location.href = data.url as string;
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      toast({
        title: t("proposal.paymentFailedTitle"),
        description: error?.message || t("proposal.paymentFailedDesc"),
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  const handleConfirmReceipt = async () => {
    if (!selectedProposal) return;
    const reservation = payments[selectedProposal.id];
    if (!reservation) {
      toast({
        title: t("common.error"),
        description: t("proposal.paymentNotFound"),
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("release-funds-to-findr", {
        body: { reservationId: reservation.id },
      });
      if (error) {
        // Récupère le message d'erreur réel renvoyé par la fonction (statut non-2xx)
        let detail = error.message;
        const res = (error as { context?: Response })?.context;
        if (res && typeof res.json === "function") {
          try {
            const payload = await res.json();
            if (payload?.error) detail = payload.error;
          } catch {
            /* corps non JSON */
          }
        }
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);


      toast({
        title: t("proposal.transactionDoneTitle"),
        description: t("proposal.transactionDoneDesc"),
      });

      setConfirmReceiptDialog(false);
      await fetchPayments();
      onProposalUpdate();
    } catch (error: any) {
      console.error("Error confirming receipt:", error);
      toast({
        title: t("common.error"),
        description: error?.message || t("proposal.confirmReceiptError"),
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };


  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(i18n.language, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const getStatusBadge = (proposal: Proposal) => {
    const ps = payments[proposal.id]?.payment_status;
    const isFindrView = user?.id === proposal.findr_id;
    switch (ps) {
      case "en_attente_paiement":
        return <Badge className="bg-warning text-warning-foreground">{t("proposal.paymentPending")}</Badge>;
      case "paye_attente_etiquette":
        return <Badge className="bg-success text-success-foreground">{isFindrView ? t("proposal.statusAwaitingLabelFindr") : t("proposal.statusAwaitingLabelBuyr")}</Badge>;
      case "etiquette_refusee":
        return <Badge className="bg-warning text-warning-foreground">{isFindrView ? t("proposal.statusLabelRejectedFindr") : t("proposal.statusLabelRejectedBuyr")}</Badge>;
      case "paye_en_attente_reception":
        return <Badge className="bg-success text-success-foreground">{isFindrView ? t("proposal.statusPaidToShip") : t("proposal.statusPaid")}</Badge>;
      case "expedie":
        return <Badge className="bg-success text-success-foreground">{t("proposal.statusShipped")}</Badge>;
      case "livre":
        return <Badge className="bg-success text-success-foreground">{t("proposal.statusDelivered")}</Badge>;
      case "termine":
        return <Badge className="bg-success text-success-foreground">{t("proposal.statusDone")}</Badge>;
      case "annule":
        return <Badge variant="destructive">{t("proposal.statusCancelled")}</Badge>;
    }
    const status = proposal.status;
    switch (status) {
      case "pending":
        return <Badge variant="secondary">{t("proposal.pending")}</Badge>;
      case "accepted_pending":
        return <Badge className="bg-warning text-warning-foreground">{t("proposal.paymentPending")}</Badge>;
      case "completed":
        return <Badge className="bg-success text-success-foreground">{t("proposal.completed")}</Badge>;
      case "rejected":
        return <Badge variant="destructive">{t("proposal.rejected")}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (proposals.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p>{t("proposal.empty")}</p>
        {!isOwner && <p className="text-sm mt-1">{t("proposal.beFirst")}</p>}
      </div>
    );
  }

  const findrFirstName = (proposal: Proposal) => proposal.findr_profile?.full_name?.trim().split(/\s+/)[0] ?? "";

  const renderProposal = (proposal: Proposal, index: number, highlight = false) => {
    const isPendingBuyr = isOwner && proposal.status === "pending";
    const buyrLabelPending = isOwner && isAwaitingBuyrLabel(payments[proposal.id]);
    const fees = computeFees(proposal.proposed_price);
    return (
    <div key={proposal.id} style={highlight ? { border: "2px solid #D9BB87", borderRadius: 14, padding: 3, position: "relative" } : undefined}>
      {highlight && (
        <span
          style={{
            position: "absolute",
            top: -10,
            left: 14,
            zIndex: 2,
            backgroundColor: "#D9BB87",
            color: "#070E42",
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.04em",
            padding: "3px 10px",
            borderRadius: 999,
          }}
        >
           {t("proposal.selected")}
        </span>
      )}
          <motion.div
            key={proposal.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card 
              className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => {
                setSelectedProposal(proposal);
                setDetailDialogOpen(true);
              }}
            >
              <CardContent className="p-4">
                <div className="flex gap-3">
                  {/* Images */}
                  {proposal.image_urls && proposal.image_urls.length > 0 ? (
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 group">
                      <img loading="lazy" decoding="async" width={80} height={80}
                        src={proposal.image_urls[0]}
                        alt={proposal.title}
                        className="w-full h-full object-cover"
                      />
                      {proposal.image_urls.length > 1 && (
                        <div className="absolute bottom-1 right-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                          +{proposal.image_urls.length - 1}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Eye className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-secondary flex items-center justify-center flex-shrink-0">
                      <Package className="w-7 h-7 text-muted-foreground" />
                    </div>
                  )}

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1 mb-1">
                       <TranslatedContent type="proposal" id={proposal.id} title={proposal.title} description={proposal.description} sourceLang={proposal.source_lang}>
                         {({ title }) => <h4 className={isPendingBuyr ? "font-display font-medium text-[17px] text-navy-primary leading-tight line-clamp-2" : "font-semibold text-primary text-sm leading-tight line-clamp-2"}>{title}</h4>}
                       </TranslatedContent>
                      {getStatusBadge(proposal)}
                    </div>
                    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/profil/${proposal.findr_id}`); }}
                        className={`${isPendingBuyr ? "text-proposal-muted" : "text-muted-foreground"} text-xs hover:text-accent transition-colors flex items-center gap-1`}
                      >
                        {isPendingBuyr ? t("proposal.proposedBy", { name: proposal.findr_profile?.full_name || "findr" }) : proposal.findr_profile?.full_name || "findr"}
                        {proposal.findr_profile?.is_premium && (
                          <Crown className="w-3 h-3 text-accent" />
                        )}
                      </button>
                      {isOwner && <UserRatingInline userId={proposal.findr_id} newLabel={t("reviewsPage.inline.newFindr")} />}
                    </div>

                    {isPendingBuyr && (
                      <div className="mt-3">
                        <p className="proposal-total-label text-[11px] uppercase text-proposal-price-label">{t("proposal.totalToPay")}</p>
                        <p
                          className="text-[22px] font-medium text-navy-primary"
                          aria-label={t("proposal.totalToPayAria", { amount: formatPrice(fees.total, i18n.language).replace(" €", "") })}
                        >
                          {formatPrice(fees.total, i18n.language)}
                        </p>
                        <div className="text-xs text-proposal-muted leading-relaxed">
                          {t("proposal.priceBreakdown", { price: formatPrice(fees.objectPrice, i18n.language), fee: formatPrice(fees.buyrFee, i18n.language) })}{" "}
                          <ServiceFeeLabel iconOnly />
                        </div>
                        <ShippingEstimate weightKg={proposal.parcel_weight_kg} className="text-proposal-muted mt-1" />
                      </div>
                    )}

                     {proposal.description && <TranslatedContent type="proposal" id={proposal.id} title={proposal.title} description={proposal.description} sourceLang={proposal.source_lang}>
                       {({ description }) => description ? <p className="text-xs text-muted-foreground line-clamp-2 mb-1.5">{description}</p> : null}
                     </TranslatedContent>}

                    {!isPendingBuyr && <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-accent">
                        {formatPrice(proposal.proposed_price, i18n.language)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(proposal.created_at)}
                      </span>
                    </div>}
                  </div>
                </div>

                {/* Action buttons - full width below */}
                <div className="mt-3 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {isOwner && proposal.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                        onClick={() => handleReject(proposal)}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                         {t("proposal.reject")}
                      </Button>
                      <Button
                        size="sm"
                        className="bg-success hover:bg-success/90 text-success-foreground"
                        onClick={() => handleAccept(proposal)}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                         {t("proposal.accept")}
                      </Button>
                    </>
                  )}

                  {/* Litige en cours : remplace l'affichage normal du statut */}
                  {payments[proposal.id]?.dispute_status === "ouvert" && (
                    <DisputeBanner
                      reason={payments[proposal.id]?.dispute_reason}
                      description={payments[proposal.id]?.dispute_description}
                      showDetails={user?.id === proposal.findr_id}
                    />
                  )}

                  {/* Buyr, parcours étiquette : encadré d'action vers la page de transaction */}
                  {buyrLabelPending && payments[proposal.id]?.dispute_status !== "ouvert" && (
                    <BuyrLabelActionBox
                      reservationId={payments[proposal.id]!.id}
                      reservation={payments[proposal.id]!}
                      findrFirstName={findrFirstName(proposal)}
                    />
                  )}

                  {payments[proposal.id]?.dispute_status !== "ouvert" &&
                    !buyrLabelPending &&
                    ["paye_attente_etiquette", "etiquette_refusee", "paye_en_attente_reception", "expedie", "livre", "versement_en_revue"].includes(
                      payments[proposal.id]?.payment_status ?? "",
                    ) && (
                      <div className="w-full flex flex-wrap items-center gap-2 bg-success/10 border border-success/30 rounded-lg p-2 text-xs text-foreground">
                        {isOwner
                          ? t("proposal.secureAwaiting")
                          : t("proposal.secureAwaitingFindr", { name: buyrFirstName || "buyr" })}
                        {payments[proposal.id]?.tracking_status && (
                          <span className="font-medium text-primary">
                            · {payments[proposal.id]?.tracking_status}
                          </span>
                        )}
                        {payments[proposal.id]?.tracking_number && (
                          <>
                          <a
                            href={
                              trackingUrl(
                                payments[proposal.id]?.carrier,
                                payments[proposal.id]?.tracking_number,
                              ) ?? "#"
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2 hover:text-accent"
                          >
                            {payments[proposal.id]?.carrier} —{" "}
                            {payments[proposal.id]?.tracking_number}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <TrackingRecognition recognized={payments[proposal.id]?.tracking_recognized} isFindr={!isOwner} />
                          </>
                        )}
                      </div>

                    )}

                  {/* Buyr : choix du mode de livraison, obligatoire avant expédition */}
                  {isOwner &&
                    payments[proposal.id]?.payment_status === "paye_en_attente_reception" &&
                    !payments[proposal.id]?.shipped_at &&
                    !isLabelFlowSale(payments[proposal.id]) && (
                      <DeliveryChoicePicker
                        reservationId={payments[proposal.id]!.id}
                        value={{
                          delivery_type:
                            (payments[proposal.id]?.delivery_type as
                              | "domicile"
                              | "point_relais"
                              | null) ?? null,
                          delivery_address: payments[proposal.id]?.delivery_address ?? null,
                          delivery_relay_point:
                            payments[proposal.id]?.delivery_relay_point ?? null,
                        }}
                        onSaved={fetchPayments}
                      />
                    )}

                  {/* Findr : marquer comme expédié */}
                  {user?.id === proposal.findr_id &&
                    payments[proposal.id]?.payment_status === "paye_en_attente_reception" &&
                    !payments[proposal.id]?.shipped_at && (
                      <>
                        {isLabelFlowSale(payments[proposal.id]) ? null : payments[proposal.id]?.delivery_type ? (
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedProposal(proposal);
                              setShipDialogOpen(true);
                            }}
                          >
                            <Truck className="w-4 h-4 mr-1" />
                            {t("proposal.markShipped")}
                          </Button>
                        ) : (
                          <p className="w-full text-xs text-muted-foreground">
                            {t("delivery.waitingBuyr")}
                          </p>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                          onClick={() => {
                            setSelectedProposal(proposal);
                            setCancelDialogOpen(true);
                          }}
                        >
                          {t("proposal.cannotSupply")}
                        </Button>
                      </>
                    )}

                  {isOwner &&
                    payments[proposal.id]?.dispute_status !== "ouvert" &&
                    ["paye_en_attente_reception", "expedie", "livre"].includes(
                      payments[proposal.id]?.payment_status ?? "",
                    ) && (
                      <>
                        {["expedie", "livre"].includes(payments[proposal.id]?.payment_status ?? "") ? (
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedProposal(proposal);
                            setConfirmReceiptDialog(true);
                          }}
                        >
                          <Package className="w-4 h-4 mr-1" />
                          {t("proposal.confirmReceipt")}
                        </Button>
                        ) : (
                          <p className="text-xs text-muted-foreground">{t("proposal.confirmAfterShipping")}</p>
                        )}
                        <button
                          type="button"
                          className="text-xs text-muted-foreground underline hover:text-destructive transition-colors"
                          onClick={() => {
                            setSelectedProposal(proposal);
                            setDisputeDialogOpen(true);
                          }}
                        >
                          {t("proposal.reportProblem")}
                        </button>
                      </>
                    )}

                  {(isOwner || user?.id === proposal.findr_id) && showTransactionLink(payments[proposal.id]) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/transaction/${payments[proposal.id]!.id}`)}
                    >
                      {t("transaction.viewTransaction")}
                    </Button>
                  )}

                  {isOwner && canBuyrCancel(payments[proposal.id]) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      onClick={() => {
                        setSelectedProposal(proposal);
                        setCancelDialogOpen(true);
                      }}
                    >
                      {t("proposal.noNewsCancel")}
                    </Button>
                  )}

                  {isOwner &&
                    payments[proposal.id]?.dispute_status !== "ouvert" &&
                    cancelCountdown(payments[proposal.id]) && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {cancelCountdown(payments[proposal.id])}
                      </p>
                    )}



                  {/* Edit button for findr */}
                  {user?.id === proposal.findr_id && proposal.status === "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/modifier-proposition/${proposal.id}`)}
                    >
                       {t("proposal.edit")}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
    </div>
    );
  };

  const acceptedProposal = proposals.find(
    (p) => p.status === "accepted_pending" || p.status === "completed"
  );
  const otherProposals = proposals.filter((p) => p.id !== acceptedProposal?.id);
  const acceptedPayment = acceptedProposal ? payments[acceptedProposal.id] : null;
  const dealDone =
    acceptedProposal?.status === "completed" ||
    acceptedPayment?.payment_status === "termine";

  return (
    <div className="space-y-4">
      {acceptedProposal ? (
        <>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              backgroundColor: dealDone ? "#E2F3E6" : "#FBF3E3",
              color: dealDone ? "#1F7A34" : "#8B7333",
              border: `1px solid ${dealDone ? "rgba(31,122,52,0.25)" : "#D9BB87"}`,
              borderRadius: 999,
              padding: "6px 14px",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
             {dealDone
               ? t("proposal.dealDone")
               : isOwner
                 ? t("proposal.purchaseInProgress")
                 : user?.id === acceptedProposal.findr_id
                   ? t("proposal.saleInProgress")
                   : t("proposal.transactionInProgress")}
          </div>

          {renderProposal(acceptedProposal, 0, true)}

          {otherProposals.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowOthers((v) => !v)}
                className="w-full flex items-center justify-between"
                style={{
                  backgroundColor: "#F5F0EA",
                  border: "1px solid rgba(7,14,66,0.10)",
                  borderRadius: 10,
                  padding: "10px 14px",
                  fontSize: 13,
                  fontWeight: 500,
                  color: "#070E42",
                  cursor: "pointer",
                }}
              >
                <span>
                  Voir les {otherProposals.length} proposition
                  {otherProposals.length > 1 ? "s" : ""} non retenue
                  {otherProposals.length > 1 ? "s" : ""}
                </span>
                <ChevronDown
                  className="w-4 h-4 transition-transform"
                  style={{ transform: showOthers ? "rotate(180deg)" : "none" }}
                />
              </button>
              {showOthers && (
                <div className="space-y-4 mt-3" style={{ opacity: 0.85 }}>
                  {otherProposals.map((p, i) => renderProposal(p, i))}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <AnimatePresence>
          {proposals.map((proposal, index) => renderProposal(proposal, index))}
        </AnimatePresence>
      )}

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              <Shield className="w-5 h-5 text-accent flex-shrink-0" />
              <span className="break-words">{t("proposal.confirmPayment")}</span>
            </DialogTitle>
            <DialogDescription>
              {t("proposal.paymentHeldNotice")}
            </DialogDescription>
          </DialogHeader>

          {selectedProposal && (() => {
            const fees = getFees(selectedProposal.proposed_price);
            return (
              <div className="space-y-4 py-4">
                {/* Proposal Summary */}
                <div className="bg-secondary/50 rounded-lg p-4">
                  <div className="flex gap-3">
                    {selectedProposal.image_urls?.[0] && (
                      <img loading="lazy" decoding="async" width={64} height={64}
                        src={selectedProposal.image_urls[0]}
                        alt={selectedProposal.title}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium break-words">{selectedProposal.title}</p>
                      <p className="text-sm text-muted-foreground break-words">
                        par {selectedProposal.findr_profile?.full_name || "findr"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="bg-card border border-border rounded-lg p-4 space-y-2">
                  <div className="flex justify-between text-sm gap-4">
                    <span className="text-muted-foreground break-words">{t("proposal.itemPrice")}</span>
                    <span className="text-right flex-shrink-0">{formatPrice(fees.objectPrice, i18n.language)}</span>
                  </div>
                  <div className="flex justify-between text-sm gap-4">
                    <ServiceFeeLabel />
                    <span className="text-right flex-shrink-0">+{formatPrice(fees.buyrFee, i18n.language)}</span>
                  </div>
                  <div className="border-t border-border pt-2 flex justify-between font-semibold gap-4">
                    <span className="break-words">{t("proposal.total")}</span>
                    <span className="text-accent text-right flex-shrink-0">{formatPrice(fees.total, i18n.language)}</span>
                  </div>
                  <ShippingEstimate weightKg={selectedProposal.parcel_weight_kg} className="text-muted-foreground pt-1" />
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Shield className="w-4 h-4 text-success" />
                  <span>{t("proposal.paymentHeld")}</span>
                </div>
              </div>
            );
          })()}

          <DialogFooter>
            <Button
              onClick={handlePayment}
              disabled={isProcessing}
              className="w-full bg-accent hover:bg-accent/90 whitespace-normal"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Redirection...
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 mr-2 flex-shrink-0" />
                  <span className="break-words">Payer {selectedProposal && formatPrice(getFees(selectedProposal.proposed_price).total, i18n.language)} par carte bancaire</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Proposal Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              <Package className="w-5 h-5 text-accent flex-shrink-0" />
               <span className="break-words">{t("proposal.details")}</span>
            </DialogTitle>
          </DialogHeader>

          {selectedProposal && (
            <div className="space-y-6 py-4">
              {/* Image Carousel */}
              {selectedProposal.image_urls && selectedProposal.image_urls.length > 0 ? (
                <div className="relative">
                  {selectedProposal.image_urls.length === 1 ? (
                    <div className="aspect-video rounded-xl overflow-hidden">
                      <img loading="lazy" decoding="async" width={640} height={360}
                        src={selectedProposal.image_urls[0]}
                        alt={selectedProposal.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <Carousel className="w-full">
                      <CarouselContent>
                        {selectedProposal.image_urls.map((url, index) => (
                          <CarouselItem key={index}>
                            <div className="aspect-video rounded-xl overflow-hidden">
                              <img loading="lazy" decoding="async" width={640} height={360}
                                src={url}
                                alt={`${selectedProposal.title} - Image ${index + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </CarouselItem>
                        ))}
                      </CarouselContent>
                      <CarouselPrevious className="left-2" />
                      <CarouselNext className="right-2" />
                    </Carousel>
                  )}
                  <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" />
                    {selectedProposal.image_urls.length} photo{selectedProposal.image_urls.length > 1 ? 's' : ''}
                  </div>
                </div>
              ) : (
                <div className="aspect-video rounded-xl bg-secondary flex items-center justify-center">
                  <div className="text-center text-muted-foreground">
                    <Package className="w-12 h-12 mx-auto mb-2" />
                    <p>{t("proposal.noPhoto")}</p>
                  </div>
                </div>
              )}

              {/* Title and Price */}
              <div className="flex items-start justify-between gap-4">
                <div>
                   <TranslatedContent type="proposal" id={selectedProposal.id} title={selectedProposal.title} description={selectedProposal.description} sourceLang={selectedProposal.source_lang} showNotice>
                     {({ title }) => <h3 className="text-xl font-semibold text-primary">{title}</h3>}
                   </TranslatedContent>
                  <button
                    onClick={() => {
                      setDetailDialogOpen(false);
                      navigate(`/profil/${selectedProposal.findr_id}`);
                    }}
                    className="text-sm text-muted-foreground hover:text-accent transition-colors flex items-center gap-1 mt-1"
                  >
                    par {selectedProposal.findr_profile?.full_name || "findr"}
                    {selectedProposal.findr_profile?.is_premium && (
                      <Crown className="w-3 h-3 text-accent" />
                    )}
                  </button>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold text-accent">
                    {formatPrice(selectedProposal.proposed_price, i18n.language)}
                  </span>
                  {getStatusBadge(selectedProposal)}
                </div>
              </div>

              {/* Description */}
              {selectedProposal.description && (
                <div className="bg-secondary/50 rounded-xl p-4">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                     {t("proposal.findrMessage")}
                  </h4>
                   <TranslatedContent type="proposal" id={selectedProposal.id} title={selectedProposal.title} description={selectedProposal.description} sourceLang={selectedProposal.source_lang}>
                     {({ description }) => <p className="text-muted-foreground whitespace-pre-wrap">{description}</p>}
                   </TranslatedContent>
                </div>
              )}

              {/* Price Breakdown Preview */}
              {isOwner && selectedProposal.status === "pending" && (() => {
                const fees = getFees(selectedProposal.proposed_price);
                return (
                  <div className="bg-card border border-border rounded-lg p-4 space-y-2">
                    <h4 className="font-medium mb-2">{t("proposal.priceSummary")}</h4>
                    <div className="flex justify-between text-sm gap-4">
                      <span className="text-muted-foreground break-words">{t("proposal.itemPrice")}</span>
                      <span className="text-right flex-shrink-0">{formatPrice(fees.objectPrice, i18n.language)}</span>
                    </div>
                    <div className="flex justify-between text-sm gap-4">
                      <ServiceFeeLabel />
                      <span className="text-right flex-shrink-0">+{formatPrice(fees.buyrFee, i18n.language)}</span>
                    </div>
                    <div className="border-t border-border pt-2 flex justify-between font-semibold gap-4">
                      <span className="break-words">{t("proposal.totalToPay")}</span>
                      <span className="text-accent text-right flex-shrink-0">{formatPrice(fees.total, i18n.language)}</span>
                    </div>
                  </div>
                );
              })()}


              {/* Date */}
              <div className="text-sm text-muted-foreground">
                 {t("proposal.receivedOn", { date: formatDate(selectedProposal.created_at) })}
              </div>
            </div>
          )}

          <DialogFooter className="!flex-col !items-stretch gap-2 pt-2 border-t border-border/60">
            {/* Primary action first, full width */}
            {isOwner && selectedProposal?.status === "pending" && (
              <Button
                size="lg"
                className="w-full bg-success hover:bg-success/90 text-success-foreground"
                onClick={() => {
                  setDetailDialogOpen(false);
                  handleAccept(selectedProposal);
                }}
              >
                <CheckCircle2 className="w-4 h-4 mr-2 flex-shrink-0" />
                Accepter cette proposition
              </Button>
            )}

            {isOwner &&
              selectedProposal &&
              isAwaitingBuyrLabel(payments[selectedProposal.id]) &&
              payments[selectedProposal.id]?.dispute_status !== "ouvert" && (
                <BuyrLabelActionBox
                  reservationId={payments[selectedProposal.id]!.id}
                  reservation={payments[selectedProposal.id]!}
                  findrFirstName={findrFirstName(selectedProposal)}
                  onNavigate={() => setDetailDialogOpen(false)}
                />
              )}

            {isOwner &&
              selectedProposal &&
              showConfirmAfterShipping(payments[selectedProposal.id]) && (
                <p className="text-sm text-muted-foreground text-center">{t("proposal.confirmAfterShipping")}</p>
              )}

            {isOwner &&
              selectedProposal &&
              ["expedie", "livre"].includes(
                payments[selectedProposal.id]?.payment_status ?? "",
              ) && (
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    setDetailDialogOpen(false);
                    setConfirmReceiptDialog(true);
                  }}
                >
                  <Package className="w-4 h-4 mr-2 flex-shrink-0" />
                  {t("proposal.confirmReceipt")}
                </Button>
              )}

            {/* Findr can edit their own pending proposal */}
            {!isOwner && isCurrentUserFindr && selectedProposal?.status === "pending" && (
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  setDetailDialogOpen(false);
                  navigate(`/modifier-proposition/${selectedProposal.id}`);
                }}
              >
                <ExternalLink className="w-4 h-4 mr-2 flex-shrink-0" />
                Modifier ma proposition
              </Button>
            )}

            {/* Secondary actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
              {selectedProposal && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setDetailDialogOpen(false);
                    navigate(`/messagerie/${searchId}?with=${isOwner ? selectedProposal.findr_id : searchOwnerId ?? ""}`);
                  }}
                >
                  <MessageCircle className="w-4 h-4 mr-2 flex-shrink-0" />
                   {isOwner ? t("proposal.contactFindr") : t("proposal.contactBuyr")}
                </Button>
              )}

              {isOwner && selectedProposal?.status === "pending" && (
                <Button
                  variant="outline"
                  className="w-full text-destructive hover:bg-destructive hover:text-destructive-foreground"
                  onClick={() => {
                    handleReject(selectedProposal);
                    setDetailDialogOpen(false);
                  }}
                >
                  <XCircle className="w-4 h-4 mr-2 flex-shrink-0" />
                   {t("proposal.reject")}
                </Button>
              )}
            </div>

            {/* Dismiss last, discreet */}
            <Button
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={() => setDetailDialogOpen(false)}
            >
               {t("proposal.close")}
            </Button>
          </DialogFooter>

        </DialogContent>
      </Dialog>

      {/* Confirm Receipt Dialog */}
      <Dialog open={confirmReceiptDialog} onOpenChange={setConfirmReceiptDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              <Package className="w-5 h-5 text-success flex-shrink-0" />
              <span className="break-words">{t("proposal.confirmReceipt")}</span>
            </DialogTitle>
            <DialogDescription>
              {t("proposal.confirmReceiptDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-warning/10 border border-warning/30 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">
                    {t("proposal.irreversibleTitle")}
                  </p>
                  <p className="text-muted-foreground mt-1">
                    {t("proposal.irreversibleDesc")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>{t("proposal.matchesDescription")}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>{t("proposal.goodCondition")}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Shield className="w-4 h-4 text-success" />
              <span>{t("proposal.authenticityChecked")}</span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReceiptDialog(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleConfirmReceipt}
              disabled={isProcessing}
              className="bg-success hover:bg-success/90 text-success-foreground"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("common.processing")}
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  {t("proposal.confirmAndRelease")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue expédition (findr) */}
      <Dialog open={shipDialogOpen} onOpenChange={setShipDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("proposal.shipTitle")}</DialogTitle>
            <DialogDescription>
              {t("proposal.shipDescription")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="carrier">{t("proposal.carrier")}</Label>
              <Input
                id="carrier"
                placeholder="Colissimo, Chronopost, Mondial Relay, UPS…"
                value={carrier}
                onChange={(e) => { setCarrier(e.target.value); setTrackingError(null); }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tracking">{t("proposal.tracking")}</Label>
              <Input
                id="tracking"
                placeholder="Ex. 6A12345678901"
                value={trackingNumber}
                onChange={(e) => { setTrackingNumber(e.target.value); setTrackingError(null); }}
                onBlur={() => setTrackingError(validateTrackingNumber(trackingNumber, carrier))}
                aria-invalid={!!trackingError}
                aria-describedby={trackingError ? "proposal-tracking-error" : undefined}
                maxLength={64}
              />
            </div>
          </div>

          {trackingError && <p id="proposal-tracking-error" role="alert" className="text-xs text-destructive">{t(`trackingSafety.errors.${trackingError}`)}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShipDialogOpen(false)}>
              {t("proposal.cancel")}
            </Button>
            <Button onClick={handleMarkShipped} disabled={isProcessing}>
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("common.saving")}
                </>
              ) : (
                <>
                  <Truck className="w-4 h-4 mr-2" />
                  {t("proposal.confirmShipment")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogue annulation & remboursement */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("proposal.cancelRefund")}</DialogTitle>
            <DialogDescription>
              {t("proposal.cancelRefundDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-muted-foreground">
              {t("proposal.cancelRefundWarning")}
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              {t("proposal.back")}
            </Button>
            <Button variant="destructive" onClick={handleCancelRefund} disabled={isProcessing}>
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("common.processing")}
                </>
              ) : (
                t("proposal.confirmCancel")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedProposal && payments[selectedProposal.id]?.id && (
        <DisputeDialog
          open={disputeDialogOpen}
          onOpenChange={setDisputeDialogOpen}
          reservationId={payments[selectedProposal.id]!.id}
          findrId={selectedProposal.findr_id}
          searchId={searchId}
          itemTitle={selectedProposal.title}
          onSubmitted={fetchPayments}
        />
      )}
    </div>
  );
};

export default ProposalList;