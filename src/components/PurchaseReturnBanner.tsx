// Fiche d'une recherche, vue buyr : bannière affichée au retour de Stripe (?paiement=succes|annule).
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { Check, X } from "lucide-react";

export type PaymentReturnOutcome = "succes" | "annule";
export type PurchaseBannerVariant = "wait" | "slow" | "ok" | "cancel";

/** Lit ?paiement= une seule fois au montage, puis le retire de l'adresse : un rechargement ne réaffiche rien. */
export const usePaymentReturn = () => {
  const [params, setParams] = useSearchParams();
  const [outcome, setOutcome] = useState<PaymentReturnOutcome | null>(() => {
    const value = params.get("paiement");
    return value === "succes" || value === "annule" ? value : null;
  });
  useEffect(() => {
    if (!params.has("paiement")) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("paiement");
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { outcome, dismiss: () => setOutcome(null) };
};

interface Props {
  variant: PurchaseBannerVariant;
  /** Prénom du findr prévenu (variante « ok »). */
  name?: string;
  /** « ok » : la prochaine étape du buyr est l'étiquette. */
  canProvideLabel?: boolean;
  /** « cancel » : une proposition attend encore le paiement. */
  canResumePayment?: boolean;
  onAction?: () => void;
  onClose: () => void;
}

const dot = { width: 34, height: 34, borderRadius: "50%" } as const;

const PurchaseReturnBanner = ({ variant, name = "", canProvideLabel, canResumePayment, onAction, onClose }: Props) => {
  const { t } = useTranslation();

  let title: string;
  let text: string;
  let action: string | null = null;
  let icon: ReactNode;

  if (variant === "ok") {
    title = t("purchase.banner.okTitle");
    text = canProvideLabel ? t("purchase.banner.okText", { name }) : t("purchase.banner.okTextNoLabel", { name });
    if (canProvideLabel) action = t("purchase.banner.provideLabel");
    icon = (
      <span className="flex items-center justify-center shrink-0" style={{ ...dot, background: "#0A1628" }}>
        <Check size={17} strokeWidth={2.2} color="#D9BB87" />
      </span>
    );
  } else if (variant === "cancel") {
    title = t("purchase.banner.cancelTitle");
    text = canResumePayment ? t("purchase.banner.cancelText") : t("purchase.banner.cancelTextNoPending");
    if (canResumePayment) action = t("purchase.banner.resumePayment");
    icon = (
      <span className="flex items-center justify-center shrink-0" style={{ ...dot, border: "1.5px solid #9A8F7A" }}>
        <X size={14} color="#9A8F7A" />
      </span>
    );
  } else {
    title = t(variant === "slow" ? "purchase.banner.slowTitle" : "purchase.banner.waitTitle");
    text = t(variant === "slow" ? "purchase.banner.slowText" : "purchase.banner.waitText");
    icon = (
      <span
        className="shrink-0 animate-spin"
        style={{ ...dot, border: "2px solid #D9BB87", borderTopColor: "transparent" }}
      />
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="purchase-banner"
      data-variant={variant}
      className="relative mb-6 px-4 py-[14px] md:px-[22px] md:py-[18px] font-sans"
      style={{
        background: "#FFFFFF",
        border: "1px solid #E8E0D4",
        borderLeft: "3px solid #D9BB87",
        borderRadius: 12,
        boxShadow: "0 2px 8px rgba(0,0,0,.05)",
      }}
    >
      <div className="md:flex md:items-center md:gap-[14px]">
        <div className="flex items-start flex-1 min-w-0 pr-7" style={{ gap: 14 }}>
          <span aria-hidden="true" className="flex shrink-0">{icon}</span>
          <div className="min-w-0">
            <p
              className="font-display text-[17px] leading-[23px] md:text-[19px] md:leading-[26px]"
              style={{ fontWeight: 500, color: "#1A1A1A" }}
            >
              {title}
            </p>
            <p style={{ fontSize: 13, lineHeight: "19px", color: "#4A4F63", marginTop: 2 }}>{text}</p>
          </div>
        </div>
        {action && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="w-full mt-3 md:mt-0 md:w-[190px] md:mr-6 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#070E42]"
            style={{ height: 40, background: "#D9BB87", color: "#070E42", borderRadius: 8, fontSize: 14, fontWeight: 600 }}
          >
            {action}
          </button>
        )}
      </div>
      {/* Zone de toucher de 32 px, l'icône reste à 14 px du bord droit et 12 px du haut. */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t("purchase.banner.close")}
        className="absolute flex items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070E42]"
        style={{ right: 7, top: 5, width: 32, height: 32, color: "#9A8F7A" }}
      >
        <X size={18} />
      </button>
    </div>
  );
};

export default PurchaseReturnBanner;
