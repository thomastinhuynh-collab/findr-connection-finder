import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/fees";
import ContainedPhoto from "@/components/ContainedPhoto";
import PhotoLightbox from "@/components/PhotoLightbox";
import TranslatedContent from "@/components/TranslatedContent";
import { weightKey } from "@/components/ParcelWeightField";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ParcelTrackingCard from "@/components/ParcelTrackingCard";
import { exchangeCardState, withdrawErrorKey, type CardProposal, type CardReservation, type ExchangeCardState } from "@/lib/exchangeCard";

const NAVY = "#070E42";
const GOLD = "#D9BB87";
const MUTED = "#5C5648";
const LINE = "#ECE6DA";

interface Props {
  searchId: string;
  searchTitle: string;
  searchImage: string | null;
  buyrId: string;
  findrId: string;
  iAmBuyr: boolean;
  partnerFirstName: string;
  /** Prévient la conversation qu'une proposition existe (suggestions et champ adaptés). */
  onState?: (s: ExchangeCardState | null) => void;
}

/** Carte épinglée en haut d'une conversation : objet, prix, situation, une seule action. */
const ExchangeCard = ({ searchId, searchTitle, searchImage, buyrId, findrId, iAmBuyr, partnerFirstName, onState }: Props) => {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<ExchangeCardState | null>(null);
  const [proposal, setProposal] = useState<CardProposal | null>(null);
  const [image, setImage] = useState<string | null>(searchImage);
  const [deliveryType, setDeliveryType] = useState<string | null>(null);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawnBanner, setWithdrawnBanner] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [expanded, setExpanded] = useState(false);

  // Retour sur l'onglet : on relit la vente et le suivi, sans recharger les messages.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") setRefreshKey((k) => k + 1); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data: props }, { data: resas }] = await Promise.all([
        supabase.from("proposals").select("id, status, proposed_price, created_at, image_urls, title, description, parcel_weight_kg, source_lang")
          .eq("search_id", searchId).eq("findr_id", findrId),
        supabase.from("reservations")
          .select("id, status, proposal_id, expires_at, object_price, total_buyr_amount, findr_payout_amount, dispute_open, created_at, payment_status, delivery_type, label_provided_at, shipped_at, delivered_at, tracking_review_notified_at, tracking_number, carrier, label_tracking_number, label_carrier")
          .eq("search_id", searchId).eq("findr_id", findrId).eq("buyr_id", buyrId),
      ]);
      if (!alive) return;
      const s = exchangeCardState({ iAmBuyr, searchId, proposals: (props ?? []) as CardProposal[], reservations: (resas ?? []) as CardReservation[] });
      const latest = [...((props ?? []) as CardProposal[])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      const sale = ((resas ?? []) as CardReservation[]).find((r) => s?.action?.href === `/transaction/${r.id}`);
      const selected = sale?.proposal_id ? ((props ?? []) as CardProposal[]).find((p) => p.id === sale.proposal_id) ?? null : latest;
      setProposal(selected);
      setDeliveryType(sale?.delivery_type ?? null);
      setImage(selected?.image_urls?.[0] ?? searchImage);
      setState(s);
      onState?.(s);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchId, findrId, buyrId, iAmBuyr, refreshKey]);

  const withdraw = async () => {
    if (!state?.withdrawableId) return;
    setWithdrawing(true);
    setWithdrawError(null);
    const { error } = await supabase.rpc("withdraw_proposal", { _proposal_id: state.withdrawableId });
    setWithdrawing(false);
    setConfirmOpen(false);
    if (error) {
      setWithdrawError(t(`exchangeCard.withdraw.${withdrawErrorKey(error.message)}`, { name: partnerFirstName }));
      return;
    }
    const next: ExchangeCardState = { ...state, action: null, withdrawn: true, withdrawableId: null };
    setState(next);
    onState?.(next);
    setWithdrawnBanner(true);
  };

  if (!state) return null;
  const fmt = (n: number) => formatPrice(n, i18n.language);

  let situation = "";
  if (state.kind === "vente" && state.awaitingReceipt) {
    situation = t("exchangeCard.deliveredAwaiting", { name: partnerFirstName });
  } else if (state.kind === "vente" && state.step) {
    situation = t("exchangeCard.step", {
      index: state.step.index, total: state.step.total,
      name: t(`saleSteps.${state.step.labelFlow ? "label" : "legacy"}.${state.step.key}`),
    });
  } else if (state.kind === "vente") {
    situation = t("exchangeCard.saleClosed");
  } else if (state.kind === "proposition" && state.withdrawn) {
    situation = t("exchangeCard.withdrawnState");
  } else if (state.kind === "proposition") {
    situation = iAmBuyr ? t("exchangeCard.yourTurn") : t("exchangeCard.awaiting", { name: partnerFirstName });
  } else if (state.kind === "reservation" && state.reservedUntil) {
    situation = t("exchangeCard.reservedUntil", {
      date: new Date(state.reservedUntil).toLocaleDateString(i18n.language.startsWith("en") ? "en-GB" : "fr-FR", { day: "numeric", month: "long" }),
    });
  }

  const kindLabel = t(`exchangeCard.kind.${state.kind}`);
  const hasTracking = state.kind === "vente" && !!state.tracking;
  const photos = (proposal?.image_urls ?? []).filter(Boolean) as string[];
  const weight = proposal?.parcel_weight_kg != null ? t(`parcelWeight.option.${weightKey(Number(proposal.parcel_weight_kg))}`) : null;
  const delivery = deliveryType === "point_relais" ? t("transaction.relayDelivery") : deliveryType === "domicile" ? t("transaction.homeDelivery") : null;

  /** Contenu du volet : en-tête de l'échange, puis les détails apportés par le findr. */
  const body = (title: string, description: string | null) => (
    <>
      <section aria-label={t("exchangeCard.aria")} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
        {image && photos.length > 0 ? (
          <button type="button" onClick={() => setPhotoIndex(0)} aria-label={t("exchangeCard.openPhoto")}
            className="h-12 w-12 shrink-0 overflow-hidden rounded-lg focus-visible:outline focus-visible:outline-2"
            style={{ backgroundColor: "#F5F1E8", outlineColor: NAVY }}>
            <ContainedPhoto src={image} alt="" className="h-full w-full" />
          </button>
        ) : (
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg" style={{ backgroundColor: "#F5F1E8" }}>
            {image && <ContainedPhoto src={image} alt="" className="h-full w-full" />}
          </div>
        )}
        <div className="min-w-0 flex-1 basis-32">
          <p className="break-words text-sm font-semibold" style={{ color: NAVY }}>
            {proposal ? t("exchangeCard.findrProposal") : kindLabel}
          </p>
          <Link to={`/recherche/${searchId}`} className="block truncate text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2"
            style={{ color: NAVY, outlineColor: NAVY }}>{title}</Link>
          {state.price != null && (
            <p className="break-words text-xs" style={{ color: MUTED }}>
              <span className="font-semibold" style={{ color: NAVY }}>{fmt(Number(state.price))}</span>
              {state.payout != null && <> · {t("exchangeCard.youWillReceive", { amount: fmt(Number(state.payout)) })}</>}
            </p>
          )}
          {state.multipleProposals && (
            <Link to={`/recherche/${searchId}`} className="inline-flex min-h-[32px] items-center text-xs font-medium underline focus-visible:outline focus-visible:outline-2"
              style={{ color: NAVY, outlineColor: NAVY }}>{t("exchangeCard.viewProposals")}</Link>
          )}
        </div>
        {state.action && (
          <div className="flex shrink-0 flex-col items-end">
            <Link to={state.action.href}
              className="inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: GOLD, color: NAVY, outlineColor: NAVY }}>
              {t(`exchangeCard.actions.${state.action.key}`)}
            </Link>
            {state.withdrawableId && (
              <button type="button" onClick={() => { setWithdrawError(null); setConfirmOpen(true); }}
                className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium underline focus-visible:outline focus-visible:outline-2"
                style={{ color: NAVY, outlineColor: NAVY }}>
                {t("exchangeCard.withdraw.button")}
              </button>
            )}
          </div>
        )}
      </section>

      {photos.length > 1 && (
        <div className="flex flex-wrap gap-2 px-4 pb-3">
          {photos.map((src, i) => (
            <button key={src} type="button" onClick={() => setPhotoIndex(i)}
              className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border focus-visible:outline focus-visible:outline-2"
              style={{ borderColor: LINE, outlineColor: NAVY }}>
              <ContainedPhoto src={src} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}

      {description && (
        <div className="border-t px-4 py-3" style={{ borderColor: LINE }}>
          <p className="text-xs font-semibold" style={{ color: NAVY }}>{t("proposal.findrMessage")}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm" style={{ color: MUTED }}>{description}</p>
        </div>
      )}

      {(weight || delivery) && (
        <p className="border-t px-4 py-2.5 text-xs" style={{ borderColor: LINE, color: MUTED }}>
          {weight && <>{t("parcelWeight.weightLabel")} : {weight}</>}
          {weight && delivery && " · "}
          {delivery && <>{t("exchangeCard.delivery")} : {delivery}</>}
        </p>
      )}
    </>
  );

  return (
    <>
    <div className="relative" onKeyDown={(event) => {
      if (event.key === "Escape" && expanded) { event.stopPropagation(); setExpanded(false); }
    }}>
      <Button variant="ghost" className="h-auto min-h-[44px] w-full justify-between gap-3 rounded-none border-b border-border/50 bg-account-surface px-4 text-left text-xs font-normal text-muted-foreground"
        aria-expanded={expanded} aria-controls={`exchange-details-${searchId}`} onClick={() => setExpanded((value) => !value)}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">{searchTitle}</span>
          <span className="block break-words">{kindLabel}{situation ? ` · ${situation}` : ""}</span>
        </span>
        <span className="shrink-0 font-medium text-foreground">{t(expanded ? "exchangeCard.collapse" : "exchangeCard.expand")} <span aria-hidden="true">{expanded ? "−" : "+"}</span></span>
      </Button>
    <div id={`exchange-details-${searchId}`} className={expanded ? "absolute inset-x-0 top-full z-20 max-h-[60vh] overflow-y-auto overscroll-contain bg-white shadow-lg" : "hidden"}>
    <div className="border-b bg-white" style={{ borderColor: LINE }}>
    {proposal ? (
      <TranslatedContent type="proposal" id={proposal.id} title={proposal.title || searchTitle} description={proposal.description} sourceLang={proposal.source_lang}>
        {({ title, description }) => body(title, description)}
      </TranslatedContent>
    ) : body(searchTitle, null)}
    {hasTracking && state.tracking && (
      <div>
        <ParcelTrackingCard
          reservationId={state.tracking.reservationId}
          carrier={state.tracking.carrier}
          trackingNumber={state.tracking.trackingNumber}
          refreshKey={refreshKey}
          conversation
        />
      </div>
    )}
    </div>
    </div>
    </div>
    {withdrawError && (
      <p role="alert" className="border-b px-4 py-3 text-sm" style={{ borderColor: "#F3D3C4", backgroundColor: "#FEF1EA", color: "#7A2E14" }}>{withdrawError}</p>
    )}
    {withdrawnBanner && (
      <div role="status" className="flex items-center gap-3 border-b px-4 py-3 text-sm" style={{ borderColor: "#BFDCC8", backgroundColor: "#E6F4EA", color: "#14532D" }}>
        <span className="flex-1">{t("exchangeCard.withdraw.success", { name: partnerFirstName })}</span>
        <button type="button" onClick={() => setWithdrawnBanner(false)} aria-label={t("exchangeCard.closeBanner")}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2" style={{ outlineColor: "#14532D" }}>×</button>
      </div>
    )}
    <AlertDialog open={confirmOpen} onOpenChange={(o) => { if (!withdrawing) setConfirmOpen(o); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle style={{ color: NAVY }}>{t("exchangeCard.withdraw.title")}</AlertDialogTitle>
          <AlertDialogDescription style={{ color: MUTED }}>{t("exchangeCard.withdraw.text", { name: partnerFirstName })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-[44px]" disabled={withdrawing}>{t("exchangeCard.withdraw.keep")}</AlertDialogCancel>
          <AlertDialogAction className="min-h-[44px]" style={{ backgroundColor: NAVY, color: "#FFFFFF" }} disabled={withdrawing}
            onClick={(e) => { e.preventDefault(); void withdraw(); }}>
            {t("exchangeCard.withdraw.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <PhotoLightbox images={photos} index={photoIndex ?? 0} open={photoIndex !== null} alt={proposal?.title || searchTitle}
      onOpenChange={(o) => { if (!o) setPhotoIndex(null); }} onIndexChange={setPhotoIndex} />
    </>
  );
};

export default ExchangeCard;
